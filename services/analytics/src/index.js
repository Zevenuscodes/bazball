import "dotenv/config";
import { createClient } from "redis";

const RAW_TOPIC = "RAW_SCORES";
const LIVE_TOPIC = "LIVE_ANALYTICS";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

const subscriber = createClient({ url: REDIS_URL });
const publisher = createClient({ url: REDIS_URL });

const matchState = new Map();

const oversToBalls = (overs) => {
  const [whole, partial = "0"] = String(overs).split(".");
  return Number(whole) * 6 + Number(partial);
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const getPhase = (balls) => {
  if (balls <= 36) return "powerplay";
  if (balls <= 90) return "middle";
  return "death";
};

const computeAnalytics = (raw) => {
  const balls = oversToBalls(raw.score.overs);
  const prev = matchState.get(raw.matchId) || {
    runs: raw.score.runs,
    wickets: raw.score.wickets,
    balls,
    recentRuns: [],
    phaseRuns: { powerplay: 0, middle: 0, death: 0 },
    phaseBalls: { powerplay: 0, middle: 0, death: 0 }
  };

  const deltaRuns = Math.max(raw.score.runs - prev.runs, 0);
  const deltaBalls = Math.max(balls - prev.balls, 1);
  const phase = getPhase(balls);

  prev.recentRuns = [...prev.recentRuns, deltaRuns].slice(-12);
  prev.phaseRuns[phase] += deltaRuns;
  prev.phaseBalls[phase] += deltaBalls;
  prev.runs = raw.score.runs;
  prev.wickets = raw.score.wickets;
  prev.balls = balls;

  matchState.set(raw.matchId, prev);

  const runRate = balls ? (raw.score.runs / (balls / 6)) : 0;
  const recentSum = prev.recentRuns.reduce((sum, value) => sum + value, 0);
  const momentum = clamp(Math.round((recentSum / 18) * 100), 10, 95);

  const phasePerformance = {
    powerplay: prev.phaseBalls.powerplay
      ? Math.round((prev.phaseRuns.powerplay / prev.phaseBalls.powerplay) * 6)
      : 0,
    middle: prev.phaseBalls.middle
      ? Math.round((prev.phaseRuns.middle / prev.phaseBalls.middle) * 6)
      : 0,
    death: prev.phaseBalls.death
      ? Math.round((prev.phaseRuns.death / prev.phaseBalls.death) * 6)
      : 0
  };

  return {
    matchId: raw.matchId,
    venue: raw.venue,
    teams: raw.teams,
    batting: raw.batting,
    score: {
      ...raw.score,
      runRate: Number(runRate.toFixed(2)),
      reqRate: Number((runRate + 0.6).toFixed(2))
    },
    momentum,
    phase: phasePerformance,
    lastOvers: raw.lastOver
  };
};

const start = async () => {
  await Promise.all([subscriber.connect(), publisher.connect()]);
  console.log("[analytics] connected to Redis", REDIS_URL);

  await subscriber.subscribe(RAW_TOPIC, async (message) => {
    const raw = JSON.parse(message);
    const analytics = computeAnalytics(raw);
    await publisher.publish(LIVE_TOPIC, JSON.stringify(analytics));
    console.log(`[analytics] published ${analytics.matchId}`);
  });
};

start().catch((error) => {
  console.error("[analytics] fatal error", error);
  process.exit(1);
});
