import { useEffect, useMemo, useState } from "react";
import {
  Line,
  LineChart,
  Pie,
  PieChart,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PolarAngleAxis,
  PolarGrid
} from "recharts";
import { mockAnalytics } from "../mockdata/mockLive.js";

const Card = ({ title, children }) => (
  <div className="glass-panel rounded-2xl p-5">
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-sm uppercase tracking-[0.2em] text-slate-400">{title}</h3>
    </div>
    {children}
  </div>
);

const StatTile = ({ label, value }) => (
  <div className="rounded-xl border border-slate-700/70 bg-slate-950/60 p-4">
    <p className="text-xs uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-2 font-scoreboard text-2xl text-white">{value}</p>
  </div>
);

export const AnalyticsTab = () => {
  const formatLabels = useMemo(
    () => ({
      ODI: "ODI",
      T20I: "T20Is",
      Test: "Test"
    }),
    []
  );
  const [options, setOptions] = useState({
    players: [mockAnalytics.player],
    playersByTeam: {},
    opponents: [mockAnalytics.opponent],
    formats: ["Test"],
    grounds: [mockAnalytics.ground]
  });
  const [selection, setSelection] = useState({
    player: mockAnalytics.player,
    opponent: mockAnalytics.opponent,
    format: "Test",
    ground: mockAnalytics.ground
  });
  const [playerStats, setPlayerStats] = useState(null);
  const [compareStats, setCompareStats] = useState(null);
  const [comparePlayer, setComparePlayer] = useState(null);

  const historyUrl = useMemo(
    () => import.meta.env.VITE_HISTORY_URL || "http://localhost:8090",
    []
  );

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const res = await fetch(`${historyUrl}/options`);
        if (!res.ok) return;
        const data = await res.json();
        setOptions({
          players: data.players?.length ? data.players : [mockAnalytics.player],
          playersByTeam: data.playersByTeam || {},
          opponents: data.opponents?.length ? data.opponents : [mockAnalytics.opponent],
          formats: data.formats?.length ? data.formats : ["Test"],
          grounds: data.grounds?.length ? data.grounds : [mockAnalytics.ground]
        });
      } catch (error) {
        console.warn("History service not available", error);
      }
    };
    loadOptions();
  }, [historyUrl]);

  useEffect(() => {
    if (options.formats?.length && !options.formats.includes(selection.format)) {
      setSelection((prev) => ({ ...prev, format: options.formats[0] }));
    }
  }, [options.formats, selection.format]);

  useEffect(() => {
    if (!options.players?.length) return;
    if (!comparePlayer) {
      const fallback =
        options.players.find((player) => player !== selection.player) || options.players[0];
      setComparePlayer(fallback);
      return;
    }
    if (!options.players.includes(comparePlayer)) {
      setComparePlayer(options.players[0]);
    }
  }, [options.players, selection.player, comparePlayer]);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const params = new URLSearchParams({
          name: selection.player,
          opponent: selection.opponent,
          format: selection.format,
          ground: selection.ground
        });
        const res = await fetch(`${historyUrl}/player?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setPlayerStats(data);
      } catch (error) {
        setPlayerStats(null);
      }
    };
    loadStats();
  }, [historyUrl, selection]);

  useEffect(() => {
    const loadCompare = async () => {
      if (!comparePlayer) {
        setCompareStats(null);
        return;
      }
      if (comparePlayer === selection.player) {
        setCompareStats(null);
        return;
      }
      try {
        const params = new URLSearchParams({
          name: comparePlayer,
          opponent: selection.opponent,
          format: selection.format,
          ground: selection.ground
        });
        const res = await fetch(`${historyUrl}/player?${params.toString()}`);
        if (!res.ok) {
          setCompareStats(null);
          return;
        }
        const data = await res.json();
        setCompareStats(data);
      } catch (error) {
        setCompareStats(null);
      }
    };
    loadCompare();
  }, [historyUrl, comparePlayer, selection]);

  const handleComparePlayerChange = (event) => {
    setComparePlayer(event.target.value);
  };

  const hasCompare = Boolean(compareStats);
  const hasCompareMatches = compareStats?.hasMatches ?? false;

  const comparisonRows =
    playerStats && compareStats
      ? [
          { metric: "Average", a: playerStats.average, b: compareStats.average },
          { metric: "Strike Rate", a: playerStats.strikeRate, b: compareStats.strikeRate },
          {
            metric: "Boundary %",
            a: playerStats.boundaryPercent,
            b: compareStats.boundaryPercent
          },
          { metric: "Highest Runs", a: playerStats.highestRuns, b: compareStats.highestRuns },
          {
            metric: "Predicted RPB",
            a: playerStats.predictedRunsPerBall,
            b: compareStats.predictedRunsPerBall
          }
        ]
      : mockAnalytics.comparison;

  const compareNotice = comparePlayer && comparePlayer === selection.player
    ? "Pick a different player to compare."
    : !hasCompare
      ? "Select a player to compare."
      : !hasCompareMatches
        ? "No matching games for selected comparison filters."
        : null;

  const hasMatches = playerStats?.hasMatches ?? true;
  const statsCards = playerStats
    ? [
        { label: "Avg vs Team", value: hasMatches ? playerStats.average : "—" },
        { label: "Avg at Ground", value: hasMatches ? playerStats.average : "—" },
        { label: "Strike Rate", value: hasMatches ? playerStats.strikeRate : "—" },
        { label: "Boundary %", value: hasMatches ? playerStats.boundaryPercent : "—" },
        { label: "Highest Runs", value: hasMatches ? playerStats.highestRuns : "—" }
      ]
    : mockAnalytics.stats;

  const dismissalChart = playerStats
    ? hasMatches
      ? Object.entries(playerStats.dismissal || {}).map(([type, value]) => ({ type, value }))
      : []
    : mockAnalytics.dismissal;

  const groupedPlayers = Object.keys(options.playersByTeam || {}).length
    ? options.playersByTeam
    : null;
  const quickFormats = ["ODI", "T20I", "Test"];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-heading font-semibold text-white">Player Intelligence</h2>
          <p className="text-sm text-slate-400">
            Driver-style scouting with phase-wise intelligence.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {quickFormats.map((format) => {
            const isActive = selection.format === format;
            return (
              <button
                key={format}
                type="button"
                className={`rounded-full border px-4 py-2 text-xs uppercase tracking-[0.25em] ${
                  isActive
                    ? "border-neon-blue bg-neon-blue/10 text-neon-blue"
                    : "border-slate-700 bg-slate-950/70 text-slate-300"
                }`}
                onClick={() => setSelection((prev) => ({ ...prev, format }))}
              >
                {formatLabels[format] || format}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3">
          {[
            { label: "Player", key: "player", options: options.players, grouped: groupedPlayers },
            { label: "Opponent Team", key: "opponent", options: options.opponents },
            { label: "Format", key: "format", options: options.formats },
            { label: "Ground", key: "ground", options: options.grounds }
          ].map((item) => (
            <label
              key={item.label}
              className="flex flex-col text-xs uppercase tracking-widest text-slate-400"
            >
              {item.label}
              <select
                className="mt-2 rounded-lg border border-slate-700 bg-slate-950/70 text-sm text-white"
                value={selection[item.key]}
                onChange={(event) =>
                  setSelection((prev) => ({ ...prev, [item.key]: event.target.value }))
                }
              >
                {item.grouped
                  ? Object.entries(item.grouped).map(([team, players]) => (
                      <optgroup key={team} label={team}>
                        {players.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </optgroup>
                    ))
                  : item.options.map((value) => (
                      <option key={value} value={value}>
                        {item.key === "format" ? formatLabels[value] || value : value}
                      </option>
                    ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      {!hasMatches && (
        <div className="rounded-2xl border border-neon-red/40 bg-red-950/30 px-5 py-3 text-sm text-red-200">
          Player hasn’t played any {selection.format} matches at this ground against this
          opponent.
        </div>
      )}

      <div className="space-y-4">
        <h3 className="text-sm uppercase tracking-[0.3em] text-slate-400">
          Individual Player
        </h3>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {statsCards.map((stat) => (
            <StatTile key={stat.label} label={stat.label} value={stat.value} />
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Player Radar">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={mockAnalytics.radar}>
                <PolarGrid stroke="rgba(148,163,184,0.2)" />
                <PolarAngleAxis dataKey="metric" stroke="#94a3b8" />
                <Radar
                  dataKey="value"
                  stroke="#00E5FF"
                  fill="rgba(0,229,255,0.35)"
                  fillOpacity={0.6}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Form Trend">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mockAnalytics.trend}>
                <XAxis dataKey="match" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip />
                <Line type="monotone" dataKey="runs" stroke="#FF1E1E" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Dismissal Types">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dismissalChart}
                  dataKey="value"
                  nameKey="type"
                  outerRadius={85}
                  fill="#00E5FF"
                  stroke="rgba(15,23,42,0.8)"
                />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-sm uppercase tracking-[0.2em] text-slate-400">
            Player Comparison
          </h3>
          <span className="text-xs uppercase tracking-[0.2em] text-neon-blue">
            {compareStats?.player ? `${playerStats?.player} vs ${compareStats.player}` : "A vs B"}
          </span>
        </div>
        <div className="mb-5 flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs uppercase tracking-widest text-slate-400">
            Compare Player
            <select
              className="mt-2 rounded-lg border border-slate-700 bg-slate-950/70 text-sm text-white"
              value={comparePlayer || ""}
              onChange={handleComparePlayerChange}
            >
              <option value="" disabled>
                Select player
              </option>
              {groupedPlayers
                ? Object.entries(groupedPlayers).map(([team, players]) => (
                    <optgroup key={team} label={team}>
                      {players.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </optgroup>
                  ))
                : options.players.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
            </select>
          </label>
          {compareNotice && (
            <p className="text-xs text-neon-red">{compareNotice}</p>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {comparisonRows.map((row) => (
            <div
              key={row.metric}
              className="rounded-xl border border-slate-700/70 bg-slate-950/60 p-4"
            >
              <p className="text-xs uppercase tracking-widest text-slate-400">{row.metric}</p>
              <div className="mt-3 flex items-center justify-between text-white">
                <span className="font-scoreboard text-lg">{row.a}</span>
                <span className="text-xs text-slate-400">vs</span>
                <span className="font-scoreboard text-lg text-neon-blue">{row.b}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
