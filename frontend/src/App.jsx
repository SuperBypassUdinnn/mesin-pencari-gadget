import { Suspense, lazy, useState } from "react";
import { MotionConfig } from "framer-motion";
import Navbar from "./components/Navbar.jsx";
import SearchPage from "./pages/SearchPage.jsx";
import EvaluationDashboard from "./pages/EvaluationDashboard.jsx";
import AnalysisPage from "./pages/AnalysisPage.jsx";

// Agentation: dev-only visual feedback toolbar (click elements, annotate,
// structured selectors for AI agents). Lazy-loaded so the production bundle
// never includes it; disabled under Vitest (MODE === "test") to keep tests
// free of injected toolbar DOM.
const isDevRuntime = import.meta.env.DEV && import.meta.env.MODE !== "test";
const AgentationPanel = isDevRuntime
  ? lazy(() => import("agentation").then((m) => ({ default: m.Agentation })))
  : null;

export default function App() {
  const [view, setView] = useState("pencarian");

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-ink-950 text-slate-100">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
          <div className="grid-backdrop absolute inset-x-0 top-0 h-[560px]" />
          <div className="absolute -left-40 top-20 h-80 w-80 animate-float rounded-full bg-sky-500/10 blur-3xl" />
          <div className="absolute -right-32 top-0 h-96 w-96 animate-float rounded-full bg-violet-500/10 blur-3xl [animation-delay:-4s]" />
          <div className="absolute bottom-0 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-blue-600/[0.07] blur-3xl" />
        </div>

        <Navbar view={view} onChangeView={setView} />

        <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          {/* All pages stay mounted so search results and the pipeline lab
              keep their state across view switches; the fade-up class is
              re-applied on activation, which replays the entrance. */}
          <div className={view === "pencarian" ? "animate-fade-up" : "hidden"}>
            <SearchPage />
          </div>
          <div className={view === "evaluasi" ? "animate-fade-up" : "hidden"}>
            <EvaluationDashboard />
          </div>
          <div className={view === "analisis" ? "animate-fade-up" : "hidden"}>
            <AnalysisPage />
          </div>
        </main>

        <footer className="relative border-t border-white/[0.06]">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
            Kelompok 4 &middot; Penelusuran Informasi &middot; FMIPA Universitas
            Syiah Kuala
          </div>
        </footer>

        {AgentationPanel && (
          <Suspense fallback={null}>
            <AgentationPanel endpoint="http://localhost:4747" />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}
