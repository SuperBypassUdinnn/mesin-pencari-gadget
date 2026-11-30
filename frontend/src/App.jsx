import { useState } from "react";
import Navbar from "./components/Navbar.jsx";
import SearchPage from "./pages/SearchPage.jsx";
import EvaluationDashboard from "./pages/EvaluationDashboard.jsx";

export default function App() {
  const [view, setView] = useState("pencarian");

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-ink-950 text-slate-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <div className="grid-backdrop absolute inset-x-0 top-0 h-[560px]" />
        <div className="absolute -left-40 top-20 h-80 w-80 animate-float rounded-full bg-sky-500/10 blur-3xl" />
        <div className="absolute -right-32 top-0 h-96 w-96 animate-float rounded-full bg-violet-500/10 blur-3xl [animation-delay:-4s]" />
        <div className="absolute bottom-0 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-blue-600/[0.07] blur-3xl" />
      </div>

      <Navbar view={view} onChangeView={setView} />

      <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div key={view} className="animate-fade-up">
          {view === "evaluasi" ? <EvaluationDashboard /> : <SearchPage />}
        </div>
      </main>

      <footer className="relative border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Kelompok 4 &middot; Penelusuran Informasi &middot; FMIPA
            Universitas Syiah Kuala
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Okapi BM25</span>
            <span className="chip">Sentence-BERT</span>
            <span className="chip">900 dokumen</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
