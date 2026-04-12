import { mockEngine } from "../mockdata/mockLive.js";

const StatusPill = ({ status }) => (
  <span
    className={`rounded-full px-3 py-1 text-xs font-semibold ${
      status === "Online"
        ? "bg-emerald-500/20 text-emerald-300"
        : "bg-rose-500/20 text-rose-300"
    }`}
  >
    {status}
  </span>
);

export const EngineTab = () => {
  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-2xl font-heading font-semibold text-white">Pipeline Engine</h2>
        <p className="text-sm text-slate-400">Distributed service health and throughput.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {mockEngine.services.map((service) => (
          <div key={service.name} className="glass-panel rounded-2xl p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{service.name}</p>
            <div className="mt-4 flex items-center justify-between">
              <span className="font-scoreboard text-2xl text-white">Online</span>
              <StatusPill status={service.status} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {mockEngine.throughput.map((metric) => (
          <div key={metric.label} className="glass-panel rounded-2xl p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{metric.label}</p>
            <p className="mt-3 font-scoreboard text-3xl text-neon-blue">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm uppercase tracking-[0.2em] text-slate-400">Redis Topics</h3>
          <span className="text-xs uppercase tracking-[0.2em] text-neon-blue">Live</span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {mockEngine.topics.map((topic) => (
            <div key={topic.name} className="rounded-xl border border-slate-700/70 bg-slate-950/60 p-4">
              <p className="text-xs uppercase tracking-widest text-slate-400">{topic.name}</p>
              <p className="mt-2 font-scoreboard text-xl text-white">{topic.rate}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
