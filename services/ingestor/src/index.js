import "dotenv/config";
import fs from "node:fs/promises";
import { createClient } from "redis";

const RAW_TOPIC = "RAW_SCORES";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const POLL_INTERVAL = Number(process.env.POLL_INTERVAL || 10000);
const USE_MOCK = process.env.USE_MOCK === "true";
const CRIC_API_URL =
  process.env.CRIC_API_URL || "https://api.cricapi.com/v1/currentMatches";
const CRIC_API_OFFSET = process.env.CRIC_API_OFFSET || "0";
const CRIC_API_KEY = process.env.CRIC_API_KEY;
const ALLOW_MOCK_FALLBACK =
  process.env.ALLOW_MOCK_FALLBACK !== undefined
    ? process.env.ALLOW_MOCK_FALLBACK === "true"
    : !CRIC_API_KEY;
const CURRENT_MATCH_ID = process.env.CURRENT_MATCH_ID;
const MATCH_TEAM = process.env.MATCH_TEAM;
const MATCH_FILTER = process.env.MATCH_FILTER;
const CRICKET_API_BASE =
  process.env.CRICKET_API_BASE || "https://rest.cricketapi.com/rest/v2";
const CRICKET_API_ACCESS_TOKEN =
  process.env.CRICKET_API_ACCESS_TOKEN || process.env.CRICKET_API_TOKEN;
const CRICKET_MATCH_KEY = process.env.CRICKET_MATCH_KEY || process.env.MATCH_KEY;
const LOCAL_MATCH_PATH = process.env.LOCAL_MATCH_PATH;
const AUTO_SIMULATE = process.env.AUTO_SIMULATE === "true";

const publisher = createClient({ url: REDIS_URL });
const lastPublished = new Map();

const mockState = {
  matchId: "INDvAUS-001",
  venue: "Wankhede Stadium",
  teams: {
    home: { code: "IND", name: "India" },
    away: { code: "AUS", name: "Australia" }
  },
  batting: "IND",
  score: {
    runs: 136,
    wickets: 3,
    overs: 14.0
  },
  lastOver: "1 4 6 2 1 0"
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const normalizeText = (value) => String(value || "").trim().toLowerCase();
const teamCode = (name) => (name ? name.slice(0, 3).toUpperCase() : "TBD");

const isCompletedStatus = (statusValue) => {
  const status = normalizeText(statusValue);
  return (
    status.includes("won") ||
    status.includes("result") ||
    status.includes("abandon") ||
    status.includes("no result") ||
    status.includes("cancel") ||
    status.includes("completed")
  );
};

const getBattingTeam = (match) => {
  const inning = match?.score?.[0]?.inning || "";
  const inningName = normalizeText(inning);
  const teams = match?.teams || [];
  const teamFromInning = teams.find((team) => inningName.includes(normalizeText(team)));
  return teamFromInning || teams[0];
};

const isLiveMatch = (match) => {
  if (match?.matchStarted && !match?.matchEnded) return true;
  if (match?.matchEnded) return false;
  const status = normalizeText(match?.status);
  if (isCompletedStatus(status)) return false;
  return status.includes("live") || status.includes("in progress") || status.includes("innings");
};

const isInternationalMatch = (match) => {
  const type = normalizeText(match?.matchType || match?.match_type);
  if (type) {
    return ["odi", "t20i", "test"].includes(type);
  }
  const teams = match?.teams || [];
  if (teams.length !== 2) return false;
  const hasU19 = teams.some((team) => normalizeText(team).includes("u19"));
  const hasWomen = teams.some((team) => normalizeText(team).includes("women"));
  return !hasU19 && !hasWomen;
};

const hasFilters = () => Boolean(CURRENT_MATCH_ID || MATCH_TEAM || MATCH_FILTER);

const pickMatch = (matches) => {
  if (!matches?.length) return null;
  if (CURRENT_MATCH_ID) {
    const exact = matches.find((match) => String(match.id) === String(CURRENT_MATCH_ID));
    if (exact) return exact;
  }
  if (MATCH_TEAM) {
    const teamKey = normalizeText(MATCH_TEAM);
    const teamMatch = matches.find((match) =>
      (match.teams || []).some((team) => normalizeText(team).includes(teamKey))
    );
    if (teamMatch) return teamMatch;
  }
  if (MATCH_FILTER) {
    const filterKey = normalizeText(MATCH_FILTER);
    const nameMatch = matches.find((match) =>
      normalizeText(match.name).includes(filterKey)
    );
    if (nameMatch) return nameMatch;
  }
  const live = matches.find(isLiveMatch);
  return live || matches[0];
};

const pickRecentCard = (cards, order) => {
  if (!cards?.length) return null;
  const cardByKey = new Map(cards.map((card) => [card.key, card]));
  const ordered = order?.length ? order.map((key) => cardByKey.get(key)).filter(Boolean) : cards;

  if (CRICKET_MATCH_KEY) {
    const exact = ordered.find((card) => String(card.key) === String(CRICKET_MATCH_KEY));
    if (exact) return exact;
  }
  if (CURRENT_MATCH_ID) {
    const exact = ordered.find((card) => String(card.key) === String(CURRENT_MATCH_ID));
    if (exact) return exact;
  }
  if (MATCH_TEAM) {
    const teamKey = normalizeText(MATCH_TEAM);
    const teamMatch = ordered.find((card) =>
      [card?.teams?.a?.name, card?.teams?.b?.name].some((team) =>
        normalizeText(team).includes(teamKey)
      )
    );
    if (teamMatch) return teamMatch;
  }
  if (MATCH_FILTER) {
    const filterKey = normalizeText(MATCH_FILTER);
    const nameMatch = ordered.find((card) =>
      normalizeText(card?.name).includes(filterKey) ||
      normalizeText(card?.title).includes(filterKey)
    );
    if (nameMatch) return nameMatch;
  }

  const live = ordered.find((card) => normalizeText(card?.status).includes("start"));
  return live || ordered[0];
};

const parseOvers = (value) => {
  if (value === undefined || value === null) return 0;
  const num = Number(value);
  return Number.isNaN(num) ? 0 : num;
};

const pickLatestInnings = (innings) => {
  if (!innings) return null;
  const entries = Object.values(innings);
  if (!entries.length) return null;
  return entries.reduce((best, current) => {
    if (!best) return current;
    const bestOvers = parseOvers(best.overs || best.overs_str);
    const currentOvers = parseOvers(current.overs || current.overs_str);
    return currentOvers >= bestOvers ? current : best;
  }, null);
};

const buildLastOver = (balls, order) => {
  if (!balls || !order?.length) return null;
  const outputs = order.map((ballId) => {
    const ball = balls[ballId];
    if (!ball) return null;
    if (ball.wicket || ball.wicket_type) return "W";
    if (typeof ball.runs === "number") return String(ball.runs);
    if (typeof ball?.batsman?.runs === "number") return String(ball.batsman.runs);
    return "0";
  });
  const filtered = outputs.filter(Boolean);
  return filtered.length ? filtered.join(" ") : null;
};

const advanceMock = () => {
  const runsThisBall = Math.floor(Math.random() * 7);
  const wicket = Math.random() < 0.05;
  if (wicket) {
    mockState.score.wickets = clamp(mockState.score.wickets + 1, 0, 10);
  }
  mockState.score.runs += runsThisBall;
  const totalBalls = Math.round(mockState.score.overs * 6) + 1;
  mockState.score.overs = Math.round((totalBalls / 6) * 10) / 10;
  // Always update lastOver to force change detection
  const lastOverArray = (mockState.lastOver || "").split(" ");
  lastOverArray.push(wicket ? "W" : String(runsThisBall));
  mockState.lastOver = lastOverArray.slice(-6).join(" ");

  return {
    ...mockState,
    lastOver: mockState.lastOver
  };
};

const writeLocalMatch = async (payload) => {
  if (!LOCAL_MATCH_PATH) return;
  await fs.writeFile(LOCAL_MATCH_PATH, JSON.stringify(payload, null, 2));
};

const simulateLocalMatch = (state) => {
  const totalOvers = 20;
  const currentOvers = Number(state.score?.overs || 0);
  const wholeOvers = Math.floor(currentOvers);
  const ballsInOver = Math.round((currentOvers - wholeOvers) * 10);
  const totalBalls = wholeOvers * 6 + ballsInOver;

  if (totalBalls >= totalOvers * 6 || state.score?.wickets >= 10) {
    return state;
  }

  const isNewOver = ballsInOver === 0;
  const lastOverArray = isNewOver
    ? []
    : String(state.lastOver || "")
      .split(" ")
      .filter(Boolean);

  const wicket = Math.random() < 0.06;
  const runs = wicket ? 0 : Math.floor(Math.random() * 7);

  const nextTotalBalls = totalBalls + 1;
  const nextWholeOvers = Math.floor(nextTotalBalls / 6);
  const nextBallsInOver = nextTotalBalls % 6;
  const nextOvers =
    nextBallsInOver === 0 ? nextWholeOvers : nextWholeOvers + nextBallsInOver / 10;

  lastOverArray.push(wicket ? "W" : String(runs));
  const trimmedLastOver = lastOverArray.slice(-6).join(" ");

  return {
    ...state,
    score: {
      runs: (state.score?.runs || 0) + runs,
      wickets: (state.score?.wickets || 0) + (wicket ? 1 : 0),
      overs: Number(nextOvers.toFixed(1))
    },
    lastOver: trimmedLastOver
  };
};

const readLocalMatch = async () => {
  if (!LOCAL_MATCH_PATH) return null;
  try {
    const raw = await fs.readFile(LOCAL_MATCH_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.error("[ingestor] Failed to read LOCAL_MATCH_PATH", error);
    return null;
  }
};

const buildCricApiPayload = (match) => {
  const battingTeamName = getBattingTeam(match);
  return {
    matchId: match.id || match.matchId || "cricapi-live",
    venue: match.venue || "Unknown",
    teams: {
      home: {
        code: teamCode(match.teams?.[0]) || "HOM",
        name: match.teams?.[0] || "Home"
      },
      away: {
        code: teamCode(match.teams?.[1]) || "AWY",
        name: match.teams?.[1] || "Away"
      }
    },
    batting: teamCode(battingTeamName),
    score: {
      runs: match.score?.[0]?.r || 0,
      wickets: match.score?.[0]?.w || 0,
      overs: Number(match.score?.[0]?.o || 0)
    },
    lastOver: match.lastOver || "1 2 0 4 1 6"
  };
};

const fetchCricApi = async () => {
  if (!CRIC_API_KEY) {
    console.warn("[ingestor] Missing CRIC_API_KEY; falling back to mock data.");
    return null;
  }
  try {
    const params = new URLSearchParams({
      apikey: CRIC_API_KEY,
      offset: CRIC_API_OFFSET
    });
    const response = await fetch(`${CRIC_API_URL}?${params.toString()}`);
    if (!response.ok) {
      console.warn(`[ingestor] CricAPI request failed (${response.status}).`);
      return null;
    }
    const data = await response.json();
    if (!data?.data?.length) return null;
    if (hasFilters()) {
      const match = pickMatch(data.data);
      return match ? buildCricApiPayload(match) : null;
    }
    const filtered = data.data
      .filter(isInternationalMatch)
      .filter(isLiveMatch);
    return filtered.map(buildCricApiPayload);
  } catch (error) {
    console.error("[ingestor] CricAPI error", error);
    return null;
  }
};

const fetchCricketApi = async () => {
  if (!CRICKET_API_ACCESS_TOKEN) {
    return null;
  }
  try {
    const recentRes = await fetch(
      `${CRICKET_API_BASE}/recent_matches/?access_token=${CRICKET_API_ACCESS_TOKEN}`
    );
    if (!recentRes.ok) {
      console.warn(`[ingestor] CricketAPI recent_matches failed (${recentRes.status}).`);
      return null;
    }
    const recent = await recentRes.json();
    const cards = recent?.data?.cards || [];
    const order = recent?.data?.intelligent_order || [];
    if (!cards.length) {
      console.warn("[ingestor] CricketAPI returned no recent matches.");
      return null;
    }
    const card = pickRecentCard(cards, order);
    const matchKey = CRICKET_MATCH_KEY || card?.key;
    if (!matchKey) return null;

    const matchRes = await fetch(
      `${CRICKET_API_BASE}/match/${matchKey}/?access_token=${CRICKET_API_ACCESS_TOKEN}`
    );
    if (!matchRes.ok) {
      console.warn(`[ingestor] CricketAPI match failed (${matchRes.status}).`);
      return null;
    }
    const match = await matchRes.json();
    const data = match?.data || {};
    const teams = data.teams || {};
    const teamA = teams?.a?.name || teams?.a?.key || "Team A";
    const teamB = teams?.b?.name || teams?.b?.key || "Team B";

    const now = data.now || {};
    const latestInnings = pickLatestInnings(data.innings);
    const runs =
      Number(now.runs ?? now.team?.runs ?? latestInnings?.runs ?? 0) || 0;
    const wickets =
      Number(now.wickets ?? now.team?.wickets ?? latestInnings?.wickets ?? 0) || 0;
    const overs = parseOvers(
      now.overs ?? now.team?.overs ?? latestInnings?.overs ?? latestInnings?.overs_str
    );

    const battingKey =
      now.batting_team || now.batting_team_key || latestInnings?.team || "a";
    const battingTeamName = battingKey === "b" ? teamB : teamA;

    let lastOver = null;
    try {
      const ballsRes = await fetch(
        `${CRICKET_API_BASE}/match/${matchKey}/balls/?access_token=${CRICKET_API_ACCESS_TOKEN}`
      );
      if (ballsRes.ok) {
        const ballsData = await ballsRes.json();
        lastOver = buildLastOver(
          ballsData?.data?.balls,
          ballsData?.data?.over?.balls
        );
      }
    } catch (error) {
      lastOver = null;
    }

    return {
      matchId: matchKey,
      venue: data.venue?.name || data.venue || "Unknown",
      teams: {
        home: { code: teamCode(teamA), name: teamA },
        away: { code: teamCode(teamB), name: teamB }
      },
      batting: teamCode(battingTeamName),
      score: {
        runs,
        wickets,
        overs
      },
      lastOver: lastOver || "1 2 0 4 1 6"
    };
  } catch (error) {
    console.error("[ingestor] CricketAPI error", error);
    return null;
  }
};

const hasScoreChanged = (next, prev) => {
  if (!prev) return true;
  return (
    next.score?.runs !== prev.score?.runs ||
    next.score?.wickets !== prev.score?.wickets ||
    next.score?.overs !== prev.score?.overs ||
    next.lastOver !== prev.lastOver
  );
};

const publishPayload = async (payload) => {
  if (!payload) return;
  const list = Array.isArray(payload) ? payload : [payload];
  for (const item of list) {
    const previous = lastPublished.get(item.matchId);
    if (!hasScoreChanged(item, previous)) {
      continue;
    }
    lastPublished.set(item.matchId, item);
    await publisher.publish(RAW_TOPIC, JSON.stringify(item));
    console.log(`[ingestor] published ${item.matchId}`);
  }
};

const poll = async () => {
  if (USE_MOCK) {
    await publishPayload(advanceMock());
    return;
  }
  let localPayload = await readLocalMatch();
  if (localPayload && AUTO_SIMULATE) {
    localPayload = simulateLocalMatch(localPayload);
    await writeLocalMatch(localPayload);
  }
  const payload = localPayload || (await fetchCricketApi()) || (await fetchCricApi());
  if (!payload && ALLOW_MOCK_FALLBACK) {
    await publishPayload(advanceMock());
    return;
  }
  if (payload) {
    await publishPayload(payload);
  }
};

const start = async () => {
  await publisher.connect();
  console.log("[ingestor] connected to Redis", REDIS_URL);
  await poll();
  setInterval(poll, POLL_INTERVAL);
};

start().catch((error) => {
  console.error("[ingestor] fatal error", error);
  process.exit(1);
});
