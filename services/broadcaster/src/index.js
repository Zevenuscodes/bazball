import "dotenv/config";
import { createClient } from "redis";
import { WebSocketServer } from "ws";

const LIVE_TOPIC = "LIVE_ANALYTICS";
const PREDICTION_TOPIC = "PREDICTIONS_STREAM";

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const WS_PORT = Number(process.env.WS_PORT || 8080);

const subscriber = createClient({ url: REDIS_URL });

const liveMap = new Map();
const predictionMap = new Map();
const MATCH_TTL_MS = Number(process.env.MATCH_TTL_MS || 120000);

const wss = new WebSocketServer({ port: WS_PORT });

const broadcast = (payload) => {
  const message = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
};

const sendSnapshot = (ws) => {
  const matches = Array.from(liveMap.values()).map((entry) => entry.data);
  const latestPrediction = matches.length
    ? predictionMap.get(matches[0].matchId)?.data
    : undefined;
  ws.send(
    JSON.stringify({
      type: "snapshot",
      matches,
      prediction: latestPrediction
    })
  );
};

wss.on("connection", (ws) => {
  sendSnapshot(ws);
});

const start = async () => {
  await subscriber.connect();
  console.log(`[broadcaster] WebSocket listening on :${WS_PORT}`);

  await subscriber.subscribe(LIVE_TOPIC, (message) => {
    const analytics = JSON.parse(message);
    liveMap.set(analytics.matchId, { data: analytics, updatedAt: Date.now() });
    broadcast({ type: "update", match: analytics });
  });

  await subscriber.subscribe(PREDICTION_TOPIC, (message) => {
    const prediction = JSON.parse(message);
    predictionMap.set(prediction.matchId, { data: prediction, updatedAt: Date.now() });
    broadcast({ type: "update", prediction });
  });

  setInterval(() => {
    const now = Date.now();
    let removed = false;
    liveMap.forEach((entry, matchId) => {
      if (now - entry.updatedAt > MATCH_TTL_MS) {
        liveMap.delete(matchId);
        predictionMap.delete(matchId);
        removed = true;
      }
    });
    if (removed) {
      broadcast({
        type: "snapshot",
        matches: Array.from(liveMap.values()).map((entry) => entry.data),
        prediction: undefined
      });
    }
  }, Math.min(15000, MATCH_TTL_MS));
};

start().catch((error) => {
  console.error("[broadcaster] fatal error", error);
  process.exit(1);
});
