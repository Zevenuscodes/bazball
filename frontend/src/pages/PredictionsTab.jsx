import { motion } from "framer-motion";

const Bar = ({ label, value, color }) => (
  <div>
    <div className="mb-2 flex items-center justify-between text-xs uppercase text-slate-400">
      <span>{label}</span>
      <span className="font-scoreboard text-white">{value}%</span>
    </div>
    <div className="h-3 w-full rounded-full bg-slate-800">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: 0.6 }}
        className="h-3 rounded-full"
        style={{ background: color }}
      />
    </div>
  </div>
);

const BallChip = ({ ball, outcome, wicket }) => (
  <div
    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${
      wicket ? "border-neon-red/60 bg-red-950/40" : "border-slate-700/70 bg-slate-950/60"
    }`}
  >
    <span className="font-scoreboard text-white">{ball}</span>
    <span className={`${wicket ? "text-neon-red" : "text-neon-blue"}`}>{outcome}</span>
  </div>
);

export const PredictionsTab = ({ prediction }) => {
  if (!prediction) return null;

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-2xl font-heading font-semibold text-white">Predictive Telemetry</h2>
        <p className="text-sm text-slate-400">
          Live next-ball risk modeling with broadcast-ready overlays.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass-panel rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Ball-by-Ball Ticker
            </h3>
            <span className="text-xs uppercase tracking-[0.2em] text-neon-blue">Live</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {prediction.balls.map((ball) => (
              <BallChip key={ball.ball} {...ball} />
            ))}
          </div>
        </div>

        <div className="glass-panel space-y-6 rounded-2xl p-6">
          <div>
            <h3 className="text-sm uppercase tracking-[0.2em] text-slate-400">
              Next-Ball Probability
            </h3>
            <p className="mt-2 font-scoreboard text-3xl text-white">
              {prediction.expectedRuns} runs expected
            </p>
          </div>
          <div className="space-y-4">
            <Bar
              label="Wicket Probability"
              value={prediction.wicketProbability}
              color="linear-gradient(90deg, #FF1E1E, #FF7A7A)"
            />
            <Bar
              label="Batter Survival"
              value={prediction.batterSurvival}
              color="linear-gradient(90deg, #00E5FF, #38BDF8)"
            />
          </div>
          <div className="rounded-xl border border-slate-700/70 bg-slate-950/60 p-4">
            <p className="text-xs uppercase tracking-widest text-slate-400">Risk Meter</p>
            <div className="mt-3 h-3 w-full rounded-full bg-slate-800">
              <div
                className="h-3 rounded-full bg-gradient-to-r from-emerald-400 via-yellow-400 to-neon-red"
                style={{ width: `${prediction.riskLevel}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Danger zone {prediction.dangerSpike ? "active" : "stable"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
