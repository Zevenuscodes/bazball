import fs from "node:fs/promises";
import path from "node:path";

const DATA_DIR =
  process.env.DATA_DIR || path.resolve(process.cwd(), "..", "..", "DATA");
const OUT_DIR = path.resolve("data");
const INDEX_PATH = path.join(OUT_DIR, "player_index.json");
const OPTIONS_PATH = path.join(OUT_DIR, "options.json");

const ensureDir = async () => {
  await fs.mkdir(OUT_DIR, { recursive: true });
};

const isLegalDelivery = (delivery) => {
  const extras = delivery.extras || {};
  return !extras.wides && !extras.noballs;
};

const getOpponent = (teams, batting) =>
  teams[0] === batting ? teams[1] : teams[0];

const initStats = () => ({
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  outs: 0,
  innings: 0,
  highestRuns: 0,
  dismissal: {}
});

const normalizeFormat = (format) => {
  const raw = String(format || "").trim();
  if (!raw) return "Unknown";
  const upper = raw.toUpperCase();
  if (upper === "T20" || upper === "T20I" || upper === "T20IS") return "T20I";
  if (upper === "ODI" || upper === "ODI(S)" || upper === "ONE DAY") return "ODI";
  if (upper === "TEST" || upper === "TESTS") return "Test";
  return raw;
};

const addDismissal = (stats, kind) => {
  stats.dismissal[kind] = (stats.dismissal[kind] || 0) + 1;
};

const updateStats = (stats, delivery, isNewInnings) => {
  const batterRuns = delivery.runs?.batter || 0;
  if (isLegalDelivery(delivery)) {
    stats.balls += 1;
  }
  stats.runs += batterRuns;
  if (batterRuns === 4) stats.fours += 1;
  if (batterRuns === 6) stats.sixes += 1;
  if (isNewInnings) stats.innings += 1;
  if (delivery.wickets?.length) {
    delivery.wickets.forEach((wicket) => {
      if (wicket.player_out === delivery.batter) {
        stats.outs += 1;
        addDismissal(stats, wicket.kind || "unknown");
      }
    });
  }
};

const updateHighest = (stats, runs) => {
  if (runs > (stats.highestRuns || 0)) {
    stats.highestRuns = runs;
  }
};

const mergeStats = (target, source) => {
  target.runs += source.runs;
  target.balls += source.balls;
  target.fours += source.fours;
  target.sixes += source.sixes;
  target.outs += source.outs;
  target.innings += source.innings;
  target.highestRuns = Math.max(target.highestRuns || 0, source.highestRuns || 0);
  Object.entries(source.dismissal).forEach(([kind, count]) => {
    target.dismissal[kind] = (target.dismissal[kind] || 0) + count;
  });
};

const buildIndex = async () => {
  const files = (await fs.readdir(DATA_DIR)).filter((file) => file.endsWith(".json"));

  const index = {};
  const options = {
    players: new Set(),
    opponents: new Set(),
    grounds: new Set(),
    formats: new Set(),
    playersByTeam: {}
  };
  const opponentTotals = {};
  const groundTotals = {};

  for (const file of files) {
    const raw = await fs.readFile(path.join(DATA_DIR, file), "utf-8");
    const match = JSON.parse(raw);
    const info = match.info || {};
    const venue = info.venue || "Unknown";
    const format = normalizeFormat(info.match_type);
    const teams = info.teams || [];
    if (teams.length < 2) continue;

    options.grounds.add(venue);
    options.formats.add(format);
    teams.forEach((team) => options.opponents.add(team));

    const roster = info.players || {};
    Object.entries(roster).forEach(([team, players]) => {
      if (!options.playersByTeam[team]) {
        options.playersByTeam[team] = new Set();
      }
      players.forEach((player) => {
        options.playersByTeam[team].add(player);
        options.players.add(player);
      });
    });

    for (const innings of match.innings || []) {
      const batting = innings.team;
      const opponent = getOpponent(teams, batting);
      const opponentKey = opponent;
      const groundKey = venue;
      const formatKey = format;
      const inningsSeen = new Set();
      const inningsRuns = {};

      for (const over of innings.overs || []) {
        for (const delivery of over.deliveries || []) {
          const batter = delivery.batter;
          if (!batter) continue;
          options.players.add(batter);
          if (!options.playersByTeam[batting]) {
            options.playersByTeam[batting] = new Set();
          }
          options.playersByTeam[batting].add(batter);
          const playerKey = batter;
          const comboKey = `${opponentKey}||${groundKey}`;
          const comboFormatKey = `${formatKey}||${opponentKey}||${groundKey}`;

          if (!index[playerKey]) {
            index[playerKey] = {
              totals: initStats(),
              byOpponent: {},
              byGround: {},
              byFormat: {},
              byComboFormat: {},
              byCombo: {}
            };
          }

          if (!index[playerKey].byOpponent[opponentKey]) {
            index[playerKey].byOpponent[opponentKey] = initStats();
          }
          if (!index[playerKey].byGround[groundKey]) {
            index[playerKey].byGround[groundKey] = initStats();
          }
          if (!index[playerKey].byFormat[formatKey]) {
            index[playerKey].byFormat[formatKey] = initStats();
          }
          if (!index[playerKey].byCombo[comboKey]) {
            index[playerKey].byCombo[comboKey] = initStats();
          }
          if (!index[playerKey].byComboFormat[comboFormatKey]) {
            index[playerKey].byComboFormat[comboFormatKey] = initStats();
          }

          const isNewInnings = !inningsSeen.has(playerKey);
          inningsSeen.add(playerKey);

          updateStats(index[playerKey].totals, delivery, isNewInnings);
          updateStats(index[playerKey].byOpponent[opponentKey], delivery, isNewInnings);
          updateStats(index[playerKey].byGround[groundKey], delivery, isNewInnings);
          updateStats(index[playerKey].byFormat[formatKey], delivery, isNewInnings);
          updateStats(index[playerKey].byCombo[comboKey], delivery, isNewInnings);
          updateStats(index[playerKey].byComboFormat[comboFormatKey], delivery, isNewInnings);

          if (!opponentTotals[opponentKey]) opponentTotals[opponentKey] = initStats();
          if (!groundTotals[groundKey]) groundTotals[groundKey] = initStats();
          updateStats(opponentTotals[opponentKey], delivery, false);
          updateStats(groundTotals[groundKey], delivery, false);

          inningsRuns[playerKey] = (inningsRuns[playerKey] || 0) + (delivery.runs?.batter || 0);
        }
      }

      Object.entries(inningsRuns).forEach(([playerKey, runs]) => {
        const comboKey = `${opponentKey}||${groundKey}`;
        const comboFormatKey = `${formatKey}||${opponentKey}||${groundKey}`;
        if (!index[playerKey]) return;
        updateHighest(index[playerKey].totals, runs);
        updateHighest(index[playerKey].byOpponent[opponentKey], runs);
        updateHighest(index[playerKey].byGround[groundKey], runs);
        updateHighest(index[playerKey].byFormat[formatKey], runs);
        updateHighest(index[playerKey].byCombo[comboKey], runs);
        updateHighest(index[playerKey].byComboFormat[comboFormatKey], runs);
      });
    }
  }

  await ensureDir();
  await fs.writeFile(INDEX_PATH, JSON.stringify(index));
  const playersByTeam = Object.fromEntries(
    Object.entries(options.playersByTeam).map(([team, players]) => [
      team,
      Array.from(players).sort()
    ])
  );

  const formatOrder = ["ODI", "T20I", "Test"];
  const sortedFormats = Array.from(options.formats).sort((a, b) => {
    const indexA = formatOrder.indexOf(a);
    const indexB = formatOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  await fs.writeFile(
    OPTIONS_PATH,
    JSON.stringify({
      players: Array.from(options.players).sort(),
      playersByTeam,
      opponents: Array.from(options.opponents).sort(),
      formats: sortedFormats,
      grounds: Array.from(options.grounds).sort(),
      opponentTotals,
      groundTotals
    })
  );

  return { indexPath: INDEX_PATH, optionsPath: OPTIONS_PATH };
};

if (process.argv[1].endsWith("indexer.js")) {
  buildIndex()
    .then(({ indexPath }) => {
      console.log(`[history] index built at ${indexPath}`);
    })
    .catch((error) => {
      console.error("[history] index build failed", error);
      process.exit(1);
    });
}

export { buildIndex, INDEX_PATH, OPTIONS_PATH };
