import "dotenv/config";
import { createClient } from "redis";

const LIVE_TOPIC = "LIVE_ANALYTICS";
const PREDICTION_TOPIC = "PREDICTIONS_STREAM";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const HISTORY_URL = process.env.HISTORY_URL || "http://localhost:8090";
const HISTORY_CACHE_TTL = Number(process.env.HISTORY_CACHE_TTL || 30000);

const subscriber = createClient({ url: REDIS_URL });
const publisher = createClient({ url: REDIS_URL });

const predictionState = new Map();
let historyCache = { loadedAt: 0, options: null };

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const loadHistoryOptions = async () => {
  const now = Date.now();
  if (historyCache.options && now - historyCache.loadedAt < HISTORY_CACHE_TTL) {
    return historyCache.options;
  }
  try {
    const res = await fetch(`${HISTORY_URL}/options`);
    if (!res.ok) return historyCache.options;
    const data = await res.json();
    historyCache = { loadedAt: now, options: data };
    return data;
  } catch (error) {
    return historyCache.options;
  }
};

const getOpponentContext = (analytics, options) => {
  const teams = [analytics.teams?.home, analytics.teams?.away].filter(Boolean);
  const batting =
    teams.find((team) => team.code === analytics.batting) ||
    teams.find((team) => (team.name || "").slice(0, 3).toUpperCase() === analytics.batting);
  const opponent = teams.find((team) => team !== batting);
  const opponentName = opponent?.name;
  const groundName = analytics.venue;
  const opponentStats = options?.opponentTotals?.[opponentName];
  const groundStats = options?.groundTotals?.[groundName];
  const opponentRate = opponentStats?.balls ? opponentStats.runs / opponentStats.balls : null;
  const groundRate = groundStats?.balls ? groundStats.runs / groundStats.balls : null;
  return { opponentName, groundName, opponentRate, groundRate };
};

const computeExpectedRuns = (analytics, context) => {
  const currentRatePerBall = analytics.score.runRate ? analytics.score.runRate / 6 : 0.8;
  const opponentRate = context.opponentRate ?? currentRatePerBall;
  const groundRate = context.groundRate ?? currentRatePerBall;
  const blended =
    currentRatePerBall * 0.6 + opponentRate * 0.2 + groundRate * 0.2;
  const momentumBoost = 1 + (analytics.momentum - 50) / 150;
  return Number(clamp(blended * momentumBoost, 0.2, 3.4).toFixed(1));
};

const buildPrediction = (analytics, expectedRuns) => {
  const wicketProbability = clamp(
    Math.round(12 + (100 - analytics.momentum) * 0.35 + analytics.score.wickets * 1.8),
    6,
    65
  );
  const batterSurvival = clamp(100 - wicketProbability + 4, 25, 95);
  const riskLevel = clamp(Math.round(wicketProbability + analytics.score.wickets * 3), 10, 90);

  const state = predictionState.get(analytics.matchId) || { balls: [] };
  const ballLabel = analytics.score.overs?.toString();
  const outcome =
    wicketProbability > 40
      ? "W"
      : expectedRuns >= 2.5
        ? "6"
        : expectedRuns >= 1.5
          ? "4"
          : "1";
  state.balls = [
    {
      ball: ballLabel,
      outcome,
      runs: expectedRuns,
      wicket: outcome === "W"
    },
    ...state.balls
  ].slice(0, 6);

  predictionState.set(analytics.matchId, state);

  return {
    matchId: analytics.matchId,
    wicketProbability,
    expectedRuns,
    batterSurvival,
    riskLevel,
    dangerSpike: wicketProbability >= 40,
    balls: state.balls
  };
};

const start = async () => {
  await Promise.all([subscriber.connect(), publisher.connect()]);
  console.log("[prediction] connected to Redis", REDIS_URL);

  await subscriber.subscribe(LIVE_TOPIC, async (message) => {
    const analytics = JSON.parse(message);
    const options = await loadHistoryOptions();
    const context = getOpponentContext(analytics, options);
    const expectedRuns = computeExpectedRuns(analytics, context);
    const prediction = buildPrediction(analytics, expectedRuns);
    prediction.context = {
      opponent: context.opponentName || null,
      ground: context.groundName || null
    };
    await publisher.publish(PREDICTION_TOPIC, JSON.stringify(prediction));
    console.log(`[prediction] published ${prediction.matchId}`);
  });
};

start().catch((error) => {
  console.error("[prediction] fatal error", error);
  process.exit(1);
});
