import { useState } from "react";
import { motion } from "framer-motion";
import { Cpu, Download, Sparkles, Timer } from "lucide-react";
import ResultCard from "./ResultCard.jsx";
import {
  buildExportFilename,
  buildSearchExport,
  downloadJson,
} from "../utils/exportResults.js";

const ENGINE_BM25 = "bm25";
const ENGINE_SBERT = "sbert";
const SKELETON_ROWS = 3;

function EngineHeader({ tone, icon: Icon, title, subtitle, latency }) {
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`icon-tile h-10 w-10 ${tone.tile}`}>
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-white">
              {title}
            </h3>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
              {subtitle}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-300">
          <Timer size={12} strokeWidth={1.8} aria-hidden="true" />
          {(Number(latency) || 0).toFixed(1)} ms
        </span>
      </div>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="panel-soft p-4" aria-hidden="true">
      <div className="mb-3 flex items-center justify-between">
        <div className="skeleton h-5 w-24" />
        <div className="skeleton h-4 w-14" />
      </div>
      <div className="skeleton mb-2 h-4 w-3/4" />
      <div className="skeleton mb-3 h-3 w-full" />
      <div className="skeleton h-3 w-2/3" />
    </div>
  );
}

function ResultList({ results, renderCard }) {
  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-10 text-center">
        <p className="text-sm text-slate-500">
          Tidak ada hasil untuk kata kunci ini.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      {results.map((item, index) => renderCard(item, index))}
    </div>
  );
}

export default function SplitView({
  bm25Results = [],
  sbertResults = [],
  bm25Latency,
  sbertLatency,
  query = "",
  onResultClick,
  loading = false,
}) {
  const [activeEngine, setActiveEngine] = useState(ENGINE_BM25);
  const bm25MaxScore = bm25Results.reduce(
    (max, item) => Math.max(max, Number(item.score) || 0),
    0
  );
  const canExport = Boolean(
    query && (bm25Results.length > 0 || sbertResults.length > 0)
  );

  const handleExport = () => {
    if (!canExport) return;

    downloadJson(
      buildExportFilename(),
      buildSearchExport({
        query,
        bm25Results,
        sbertResults,
        bm25Latency,
        sbertLatency,
      })
    );
  };

  const renderBm25Card = (item, index) => (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.045, 0.5) }}
    >
      <ResultCard
        item={item}
        engine="bm25"
        rank={index + 1}
        maxScore={bm25MaxScore}
        onResultClick={onResultClick}
      />
    </motion.div>
  );

  const renderSbertCard = (item, index) => (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.045, 0.5) }}
    >
      <ResultCard
        item={item}
        engine="sbert"
        rank={index + 1}
        maxScore={1}
        onResultClick={onResultClick}
      />
    </motion.div>
  );

  return (
    <section className="w-full">
      <div
        className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 lg:hidden"
        role="group"
        aria-label="Pilih mesin pencari"
      >
        <button
          type="button"
          aria-pressed={activeEngine === ENGINE_BM25}
          onClick={() => setActiveEngine(ENGINE_BM25)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
            activeEngine === ENGINE_BM25
              ? "bg-amber-400/15 text-amber-200 shadow-sm ring-1 ring-inset ring-amber-400/25"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Cpu size={14} strokeWidth={1.75} aria-hidden="true" />
          Okapi BM25 ({bm25Results.length})
        </button>
        <button
          type="button"
          aria-pressed={activeEngine === ENGINE_SBERT}
          onClick={() => setActiveEngine(ENGINE_SBERT)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
            activeEngine === ENGINE_SBERT
              ? "bg-indigo-400/15 text-indigo-200 shadow-sm ring-1 ring-inset ring-indigo-400/25"
              : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
          Sentence-BERT ({sbertResults.length})
        </button>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <div
          className={`panel relative flex-1 overflow-clip p-4 sm:p-5 ${
            activeEngine === ENGINE_BM25 ? "" : "hidden"
          } lg:block`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent"
          />
          <EngineHeader
            tone={{ tile: "text-amber-300" }}
            icon={Cpu}
            title="Okapi BM25"
            subtitle="Leksikal probabilistik"
            latency={bm25Latency}
          />
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
                <ResultSkeleton key={index} />
              ))}
            </div>
          ) : (
            <ResultList results={bm25Results} renderCard={renderBm25Card} />
          )}
        </div>

        <div
          className={`panel relative flex-1 overflow-clip p-4 sm:p-5 ${
            activeEngine === ENGINE_SBERT ? "" : "hidden"
          } lg:block`}
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-300/60 to-transparent"
          />
          <EngineHeader
            tone={{ tile: "text-indigo-300" }}
            icon={Sparkles}
            title="Sentence-BERT"
            subtitle="Kemiripan semantik"
            latency={sbertLatency}
          />
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
                <ResultSkeleton key={index} />
              ))}
            </div>
          ) : (
            <ResultList results={sbertResults} renderCard={renderSbertCard} />
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center">
        <span className="mr-auto hidden text-xs text-slate-500 sm:block">
          Ekspor mencakup hasil kedua engine.
        </span>
        <button
          type="button"
          onClick={handleExport}
          disabled={!canExport}
          className="btn-primary text-sm disabled:pointer-events-none disabled:opacity-60"
          title={
            canExport
              ? "Unduh hasil pencarian dalam format JSON"
              : "Jalankan pencarian terlebih dahulu"
          }
        >
          <Download size={16} strokeWidth={1.75} className="mr-2" aria-hidden="true" />
          Ekspor hasil JSON
        </button>
      </div>
    </section>
  );
}
