import fs from "node:fs/promises";
import path from "node:path";
import { buildIndex, OPTIONS_PATH } from "./indexer.js";

const MODEL_PATH = path.resolve("data", "model.json");

const loadOptions = async () => {
  try {
    const raw = await fs.readFile(OPTIONS_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    await buildIndex();
    const raw = await fs.readFile(OPTIONS_PATH, "utf-8");
    return JSON.parse(raw);
  }
};

const trainLinearRegression = (rows) => {
  let sumX1 = 0;
  let sumX2 = 0;
  let sumX3 = 0;
  let sumY = 0;
  let sumX1Y = 0;
  let sumX2Y = 0;
  let sumX3Y = 0;
  let sumX1X1 = 0;
  let sumX2X2 = 0;
  let sumX3X3 = 0;
  let sumX1X2 = 0;
  let sumX1X3 = 0;
  let sumX2X3 = 0;
  const n = rows.length;

  rows.forEach(({ x1, x2, x3, y }) => {
    sumX1 += x1;
    sumX2 += x2;
    sumX3 += x3;
    sumY += y;
    sumX1Y += x1 * y;
    sumX2Y += x2 * y;
    sumX3Y += x3 * y;
    sumX1X1 += x1 * x1;
    sumX2X2 += x2 * x2;
    sumX3X3 += x3 * x3;
    sumX1X2 += x1 * x2;
    sumX1X3 += x1 * x3;
    sumX2X3 += x2 * x3;
  });

  const A = [
    [n, sumX1, sumX2, sumX3],
    [sumX1, sumX1X1, sumX1X2, sumX1X3],
    [sumX2, sumX1X2, sumX2X2, sumX2X3],
    [sumX3, sumX1X3, sumX2X3, sumX3X3]
  ];
  const B = [sumY, sumX1Y, sumX2Y, sumX3Y];

  const gaussianElimination = (matrix, vector) => {
    const m = matrix.map((row) => row.slice());
    const v = vector.slice();
    const size = v.length;

    for (let i = 0; i < size; i += 1) {
      let maxRow = i;
      for (let k = i + 1; k < size; k += 1) {
        if (Math.abs(m[k][i]) > Math.abs(m[maxRow][i])) {
          maxRow = k;
        }
      }
      [m[i], m[maxRow]] = [m[maxRow], m[i]];
      [v[i], v[maxRow]] = [v[maxRow], v[i]];

      const pivot = m[i][i] || 1;
      for (let k = i; k < size; k += 1) {
        m[i][k] /= pivot;
      }
      v[i] /= pivot;

      for (let j = 0; j < size; j += 1) {
        if (j === i) continue;
        const factor = m[j][i];
        for (let k = i; k < size; k += 1) {
          m[j][k] -= factor * m[i][k];
        }
        v[j] -= factor * v[i];
      }
    }
    return v;
  };

  const [bias, w1, w2, w3] = gaussianElimination(A, B);
  return { bias, w1, w2, w3 };
};

const buildTrainingRows = (options) => {
  const rows = [];
  const opponentTotals = options.opponentTotals || {};
  const groundTotals = options.groundTotals || {};

  const playerIndexRaw = process.env.PLAYER_INDEX_PATH || path.resolve("data", "player_index.json");
  return fs.readFile(playerIndexRaw, "utf-8").then((raw) => {
    const index = JSON.parse(raw);
    Object.values(index).forEach((playerStats) => {
      Object.entries(playerStats.byCombo).forEach(([combo, stats]) => {
        if (stats.balls < 30) return;
        const [opponent, ground] = combo.split("||");
        const playerRate = stats.balls ? stats.runs / stats.balls : 0;
        const opponentRate = opponentTotals[opponent]?.balls
          ? opponentTotals[opponent].runs / opponentTotals[opponent].balls
          : playerRate;
        const groundRate = groundTotals[ground]?.balls
          ? groundTotals[ground].runs / groundTotals[ground].balls
          : playerRate;
        rows.push({
          x1: playerRate,
          x2: opponentRate,
          x3: groundRate,
          y: playerRate
        });
      });
    });
    return rows;
  });
};

const train = async () => {
  const options = await loadOptions();
  const rows = await buildTrainingRows(options);
  if (!rows.length) {
    throw new Error("No training rows generated.");
  }
  const weights = trainLinearRegression(rows);
  await fs.mkdir(path.resolve("data"), { recursive: true });
  await fs.writeFile(
    MODEL_PATH,
    JSON.stringify({
      trainedAt: new Date().toISOString(),
      samples: rows.length,
      weights
    })
  );
  console.log(`[history] model saved to ${MODEL_PATH}`);
};

if (process.argv[1].endsWith("trainModel.js")) {
  train().catch((error) => {
    console.error("[history] training failed", error);
    process.exit(1);
  });
}

export default train;
