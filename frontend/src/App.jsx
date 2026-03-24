import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useLiveFeed } from "./hooks/useLiveFeed.js";
import { LiveTab } from "./pages/LiveTab.jsx";
import { AnalyticsTab } from "./pages/AnalyticsTab.jsx";
import { PredictionsTab } from "./pages/PredictionsTab.jsx";
import { EngineTab } from "./pages/EngineTab.jsx";

const tabs = ["Live", "Analytics", "Predictions", "Engine"];

const fadeVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 }
};

const LandingPage = ({ onGetStarted }) => (
  <div className="min-h-screen bg-gradient-to-br from-base-900 to-base-800">
    <div className="absolute inset-0 bg-radial-grid bg-[length:32px_32px] opacity-10" />
    <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col items-center justify-center px-6 text-center">
      <p className="text-xs uppercase tracking-[0.45em] text-neon-blue">Bazball</p>
      <h1 className="mt-4 text-4xl font-heading font-bold text-white md:text-5xl">
        Cricket Intelligence Grid
      </h1>
      <p className="mt-4 max-w-2xl text-base text-slate-300 md:text-lg">
        Live match telemetry, AI predictions, and player intelligence in one control room.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          className="rounded-full bg-neon-red px-6 py-3 text-sm font-semibold uppercase tracking-[0.25em] text-white shadow-redglow"
          onClick={onGetStarted}
        >
          Get Started
        </button>
        <div className="rounded-full border border-slate-700/70 bg-slate-900/60 px-5 py-3 text-xs uppercase tracking-[0.2em] text-slate-300">
          Live data + AI insights
        </div>
      </div>
    </div>
  </div>
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingRoute />} />
      <Route
        path="/app"
        element={<AppShell />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

const LandingRoute = () => {
  const navigate = useNavigate();
  return <LandingPage onGetStarted={() => navigate("/app")} />;
};

const AppShell = () => {
  const [activeTab, setActiveTab] = useState("Live");
  const liveFeed = useLiveFeed();

  return (
    <div className="min-h-screen bg-gradient-to-br from-base-900 to-base-800">
      <div className="absolute inset-0 bg-radial-grid bg-[length:32px_32px] opacity-10" />
      <header className="relative z-10 border-b border-slate-800/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.35em] text-neon-blue">Bazball</p>
            <h1 className="text-2xl font-heading font-bold text-white">Cricket Intelligence Grid</h1>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/60 p-1">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activeTab === tab
                    ? "bg-neon-red text-white shadow-redglow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            variants={fadeVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.35 }}
          >
            {activeTab === "Live" && <LiveTab {...liveFeed} />}
            {activeTab === "Analytics" && <AnalyticsTab />}
            {activeTab === "Predictions" && <PredictionsTab prediction={liveFeed.prediction} />}
            {activeTab === "Engine" && <EngineTab />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
};
