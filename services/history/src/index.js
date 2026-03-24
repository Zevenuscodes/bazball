import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import express from "express";
import cors from "cors";
import { buildIndex, INDEX_PATH, OPTIONS_PATH } from "./indexer.js";

const PORT = Number(process.env.PORT || 8090);
const REBUILD_INDEX = process.env.REBUILD_INDEX === "true";
const TRAIN_MODEL = process.env.TRAIN_MODEL === "true";
const MODEL_PATH = path.resolve("data", "model.json");

const app = express();
app.use(cors());

const loadJson = async (filePath) => {
  const raw = await fs.readFile(filePath, "utf-8");
  return JSON.parse(raw);
};

const ensureIndex = async () => {
  if (REBUILD_INDEX) {
    await buildIndex();
  } else {
    try {
      await fs.access(INDEX_PATH);
    } catch {
      await buildIndex();
    }
  }
};

const formatStats = (stats) => {
  if (!stats) return null;
  const average = stats.outs ? stats.runs / stats.outs : stats.runs;
  const strikeRate = stats.balls ? (stats.runs / stats.balls) * 100 : 0;
  const boundaryPercent = stats.balls ? ((stats.fours + stats.sixes) / stats.balls) * 100 : 0;
    return {
    runs: stats.runs,
    balls: stats.balls,
    innings: stats.innings,
    outs: stats.outs,
      highestRuns: stats.highestRuns || 0,
    average: Number(average.toFixed(2)),
    strikeRate: Number(strikeRate.toFixed(2)),
    boundaryPercent: Number(boundaryPercent.toFixed(2)),
    fours: stats.fours,
    sixes: stats.sixes,
    dismissal: stats.dismissal
  };
};

const loadModel = async () => {
  try {
    return await loadJson(MODEL_PATH);
  } catch {
    return null;
  }
};

const predictRunsPerBall = (model, playerRate, opponentRate, groundRate) => {
  if (!model?.weights) return playerRate;
  const { bias, w1, w2, w3 } = model.weights;
  return bias + w1 * playerRate + w2 * opponentRate + w3 * groundRate;
};

const start = async () => {
  await ensureIndex();
  const index = await loadJson(INDEX_PATH);
  const options = await loadJson(OPTIONS_PATH);
  const model = await loadModel();

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/options", (req, res) => {
    res.json({
      players: options.players,
      playersByTeam: options.playersByTeam || {},
      opponents: options.opponents,
      formats: options.formats || [],
      grounds: options.grounds
    });
  });

  app.get("/player", (req, res) => {
    const { name, opponent, ground, format } = req.query;
    if (!name) {
      res.status(400).json({ error: "name query required" });
      return;
    }
    const player = index[name];
    if (!player) {
      res.status(404).json({ error: "player not found" });
      return;
    }

    const comboKey = opponent && ground ? `${opponent}||${ground}` : null;
    const comboFormatKey =
      format && opponent && ground ? `${format}||${opponent}||${ground}` : null;
    const comboStats = comboKey ? player.byCombo?.[comboKey] : null;
    const comboFormatStats = comboFormatKey ? player.byComboFormat?.[comboFormatKey] : null;

    let selectedStats = null;
    if (comboFormatKey) {
      selectedStats = comboFormatStats || null;
    } else if (format) {
      selectedStats = player.byFormat?.[format] || null;
    } else if (comboKey) {
      selectedStats = comboStats || null;
    } else if (opponent) {
      selectedStats = player.byOpponent?.[opponent] || null;
    } else if (ground) {
      selectedStats = player.byGround?.[ground] || null;
    } else {
      selectedStats = player.totals;
    }

    const hasMatches = !!selectedStats?.balls;

    const formatted = formatStats(selectedStats || player.totals);
    const selectedFormatted = selectedStats ? formatStats(selectedStats) : null;
    const opponentRate = options.opponentTotals?.[opponent]?.balls
      ? options.opponentTotals[opponent].runs / options.opponentTotals[opponent].balls
      : formatted.strikeRate / 100;
    const groundRate = options.groundTotals?.[ground]?.balls
      ? options.groundTotals[ground].runs / options.groundTotals[ground].balls
      : formatted.strikeRate / 100;
    const predictedRunsPerBall = predictRunsPerBall(
      model,
      formatted.strikeRate / 100,
      opponentRate,
      groundRate
    );

    res.json({
      ...selectedFormatted,
      hasMatches,
      totals: formatted,
      player: name,
      opponent: opponent || null,
      ground: ground || null,
      format: format || null,
      predictedRunsPerBall: Number(predictedRunsPerBall.toFixed(3))
    });
  });

  if (TRAIN_MODEL) {
    const { default: train } = await import("./trainModel.js");
    await train();
  }

  app.listen(PORT, () => {
    console.log(`[history] listening on :${PORT}`);
  });
};

start().catch((error) => {
  console.error("[history] fatal error", error);
  process.exit(1);
});
