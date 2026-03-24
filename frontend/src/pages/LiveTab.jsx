import { motion } from "framer-motion";

const badgePulse = {
  pulse: {
    scale: [1, 1.12, 1],
    boxShadow: [
      "0 0 12px rgba(255, 30, 30, 0.4)",
      "0 0 28px rgba(255, 30, 30, 0.8)",
      "0 0 12px rgba(255, 30, 30, 0.4)"
    ]
  }
};

const TeamSide = ({ team, align }) => (
  <div className={`flex items-center gap-3 ${align === "right" ? "justify-end" : ""}`}>
    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-neon-blue/60 bg-slate-900 text-lg font-bold text-neon-blue">
      {team.code}
    </div>
    <div className={`${align === "right" ? "text-right" : ""}`}>
      <p className="text-xs uppercase text-slate-400">Team</p>
      <p className="text-lg font-semibold text-white">{team.name}</p>
    </div>
  </div>
);

const MetricChip = ({ label, value }) => (
  <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-2">
    <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
    <p className="font-scoreboard text-lg text-neon-blue">{value}</p>
  </div>
);

const MomentumBar = ({ value }) => (
  <div>
    <div className="mb-2 flex items-center justify-between text-xs uppercase text-slate-400">
      <span>Momentum</span>
      <span>{value}%</span>
    </div>
    <div className="h-3 w-full rounded-full bg-slate-800">
      <div
        className="h-3 rounded-full bg-gradient-to-r from-neon-blue to-neon-red"
        style={{ width: `${value}%` }}
      />
    </div>
  </div>
);

const WinProbDial = ({ value }) => (
  <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 px-4 py-3 text-center">
    <p className="text-xs uppercase tracking-wider text-slate-400">Win Prob</p>
    <p className="font-scoreboard text-3xl text-white">{value}%</p>
    <p className="text-xs text-neon-blue">Projected</p>
  </div>
);

const MatchCard = ({ match }) => (
  <div className="glass-panel rounded-2xl p-5">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{match.venue}</p>
      <motion.span
        variants={badgePulse}
        animate="pulse"
        transition={{ duration: 1.8, repeat: Infinity }}
        className="rounded-full bg-neon-red px-3 py-1 text-xs font-semibold text-white"
      >
        LIVE
      </motion.span>
    </div>
    <div className="flex items-center justify-between">
      <TeamSide team={match.teams.home} />
      <div className="text-center">
        <p className="font-scoreboard text-3xl text-white">
          {match.score.runs}/{match.score.wickets}
        </p>
        <p className="text-sm text-slate-400">{match.score.overs} overs</p>
      </div>
      <TeamSide team={match.teams.away} align="right" />
    </div>
    <div className="mt-5 grid grid-cols-3 gap-3">
      <MetricChip label="Run Rate" value={match.score.runRate.toFixed(2)} />
      <MetricChip label="Req RR" value={match.score.reqRate.toFixed(2)} />
      <MetricChip label="Last Over" value={match.lastOvers} />
    </div>
  </div>
);

export const LiveTab = ({ matches, connected }) => {
  const hero = matches[0];

  return (
    <section className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-semibold text-white">Live Control Room</h2>
          <p className="text-sm text-slate-400">
            {connected ? "WebSocket feed connected" : "Offline mode · displaying mock data"}
          </p>
        </div>
        <div className="rounded-full border border-neon-blue/60 bg-slate-900/60 px-4 py-2 text-xs uppercase tracking-[0.25em] text-neon-blue">
          Broadcast Mode
        </div>
      </div>

      {hero && (
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="glass-panel rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{hero.venue}</p>
                <h3 className="text-2xl font-heading font-bold text-white">
                  {hero.teams.home.name} vs {hero.teams.away.name}
                </h3>
              </div>
              <motion.span
                variants={badgePulse}
                animate="pulse"
                transition={{ duration: 1.6, repeat: Infinity }}
                className="rounded-full bg-neon-red px-4 py-2 text-xs font-semibold text-white"
              >
                LIVE
              </motion.span>
            </div>
            <div className="grid gap-5 lg:grid-cols-[1fr_auto_1fr]">
              <TeamSide team={hero.teams.home} />
              <div className="rounded-2xl border border-slate-700/70 bg-slate-950/70 px-6 py-4 text-center">
                <p className="font-scoreboard text-4xl text-white">
                  {hero.score.runs}/{hero.score.wickets}
                </p>
                <p className="text-sm text-slate-400">{hero.score.overs} overs</p>
                <p className="mt-2 text-xs uppercase tracking-widest text-neon-blue">
                  {hero.batting} batting
                </p>
              </div>
              <TeamSide team={hero.teams.away} align="right" />
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              <MetricChip label="Run Rate" value={hero.score.runRate.toFixed(2)} />
              <MetricChip label="Req RR" value={hero.score.reqRate.toFixed(2)} />
              <MetricChip label="Last Over" value={hero.lastOvers} />
            </div>
          </div>

          <div className="glass-panel space-y-5 rounded-3xl p-6">
            <MomentumBar value={hero.momentum} />
            <div className="grid gap-3">
              <WinProbDial value={hero.winProb} />
              <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-4">
                <p className="text-xs uppercase text-slate-400">Phase Pulse</p>
                <div className="mt-3 space-y-2 text-sm text-white">
                  <div className="flex items-center justify-between">
                    <span>Powerplay</span>
                    <span className="font-scoreboard text-neon-blue">{hero.phase.powerplay}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Middle Overs</span>
                    <span className="font-scoreboard text-neon-blue">{hero.phase.middle}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Death Overs</span>
                    <span className="font-scoreboard text-neon-blue">{hero.phase.death}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {matches.slice(1).map((match) => (
          <MatchCard key={match.matchId} match={match} />
        ))}
      </div>
    </section>
  );
};
