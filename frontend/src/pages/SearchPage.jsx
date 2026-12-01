import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cpu, Database, GitCompareArrows, Sparkles, Zap } from "lucide-react";
import { api } from "../services/api.js";
import {
  computeOverlap,
  engineVerdict,
  histogram,
  kendallTau,
} from "../utils/analytics.js";
import SearchBar from "../components/SearchBar.jsx";
import SplitView from "../components/SplitView.jsx";
import SpecsModal from "../components/SpecsModal.jsx";

const HERO_STATS = [
  { value: "900", label: "Dokumen terindeks" },
  { value: "5", label: "Portal review" },
  { value: "2", label: "Mesin pencari" },
];

const ENGINE_CARDS = [
  {
    icon: Cpu,
    title: "Okapi BM25",
    tag: "Leksikal",
    tone: "from-amber-400/[0.12] via-amber-400/[0.04] to-transparent",
    iconTone: "text-amber-300",
    ring: "ring-amber-400/20",
    description:
      "Menang pada istilah teknis dan nama model yang persis, seperti chipset atau seri laptop.",
  },
  {
    icon: Sparkles,
    title: "Sentence-BERT",
    tag: "Semantik",
    tone: "from-violet-400/[0.12] via-violet-400/[0.04] to-transparent",
    iconTone: "text-violet-300",
    ring: "ring-violet-400/20",
    description:
      "Memahami maksud kueri bahasa alami, misalnya kebutuhan baterai tahan lama tanpa menyebut merek.",
  },
  {
    icon: GitCompareArrows,
    title: "Perbandingan",
    tag: "Analisis",
    tone: "from-sky-400/[0.12] via-sky-400/[0.04] to-transparent",
    iconTone: "text-sky-300",
    ring: "ring-sky-400/20",
    description:
      "Kesepakatan peringkat, distribusi skor, dan ekspor JSON tersedia setelah pencarian.",
  },
];

function ScoreHistogram({ values, tone, label, bins, maxValue }) {
  const buckets = histogram(values, bins, maxValue);
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.count));
  return (
    <div>
      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>
      <div className="flex h-14 items-end gap-1" aria-hidden="true">
        {buckets.map((bucket, index) => (
          <motion.div
            key={index}
            initial={{ height: 0 }}
            animate={{ height: `${(bucket.count / peak) * 100}%` }}
            transition={{ duration: 0.4, delay: index * 0.05 }}
            className={`min-h-[2px] flex-1 rounded-t ${tone}`}
            title={`${bucket.count} hasil di rentang ${bucket.from.toFixed(2)}-${bucket.to.toFixed(2)}`}
          />
        ))}
      </div>
    </div>
  );
}

function AnalysisStrip({ query, bm25Results, sbertResults }) {
  const [pipeline, setPipeline] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setPipeline(null);
    api
      .getAnalysis(query)
      .then((data) => {
        if (!cancelled) setPipeline(data);
      })
      .catch(() => {
        /* pipeline is supplementary; silent failure is acceptable */
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const overlap = computeOverlap(
    bm25Results.map((item) => item.id),
    sbertResults.map((item) => item.id)
  );
  const tau = kendallTau(
    bm25Results.map((item) => item.id),
    sbertResults.map((item) => item.id)
  );
  const tauLabel =
    tau === null ? "-" : `${tau >= 0 ? "+" : ""}${tau.toFixed(2)}`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="panel overflow-hidden"
      aria-label="Analisis hasil pencarian"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            Analisis kesepakatan mesin
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Sejauh mana Okapi BM25 dan Sentence-BERT menemukan serta
            memeringkat dokumen yang sama.
          </p>
        </div>
        <span className="chip">
          <GitCompareArrows size={12} strokeWidth={1.8} aria-hidden="true" />
          top-10 per mesin
        </span>
      </div>

      <div className="grid gap-px bg-white/[0.05] md:grid-cols-3">
        <div className="bg-ink-900/80 p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Dokumen yang sama
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {overlap.shared}
            <span className="text-sm text-slate-500">/10</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overlap.onlyBm25} hanya BM25 &middot; {overlap.onlySbert} hanya
            S-BERT
          </p>
        </div>
        <div className="bg-ink-900/80 p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Korelasi peringkat (Kendall tau)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-white">
            {tauLabel}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {engineVerdict(overlap, tau)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 bg-ink-900/80 p-5">
          <ScoreHistogram
            values={bm25Results.map((item) => item.score)}
            tone="bg-amber-400/70"
            label="Skor BM25"
            bins={5}
          />
          <ScoreHistogram
            values={sbertResults.map((item) => item.score)}
            tone="bg-indigo-400/70"
            label="Cosine S-BERT"
            bins={5}
            maxValue={1}
          />
        </div>
      </div>

      {pipeline && (
        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] px-5 py-3 sm:px-6">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
            Pipeline kueri
          </span>
          <span className="chip font-mono">{pipeline.raw}</span>
          <span className="text-slate-600">&rarr;</span>
          <span className="chip font-mono text-sky-300">
            {pipeline.stages.tokens.join(" ")}
          </span>
          <span className="text-slate-600">&rarr;</span>
          <span className="chip font-mono text-emerald-300">
            {pipeline.stages.stemmed.join(" ") || "(kosong)"}
          </span>
          <span className="text-xs text-slate-600">
            tokenisasi &rarr; stopword &rarr; stemming Sastrawi
          </span>
        </div>
      )}
    </motion.section>
  );
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [searchedQuery, setSearchedQuery] = useState("");
  const [results, setResults] = useState({ bm25: [], sbert: [] });
  const [latency, setLatency] = useState({ bm25: 0, sbert: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedDoc, setSelectedDoc] = useState(null);

  const handleSearch = useCallback(async (q) => {
    if (!q) {
      setResults({ bm25: [], sbert: [] });
      setLatency({ bm25: 0, sbert: 0 });
      setSearchedQuery("");
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.searchGadgets({ q, algo: "both", top_k: 10 });
      setResults({
        bm25: data.bm25?.results || [],
        sbert: data.sbert?.results || [],
      });
      setLatency({
        bm25: data.bm25?.latency_ms || 0,
        sbert: data.sbert?.latency_ms || 0,
      });
      setSearchedQuery(q);
    } catch (err) {
      setError(
        "Gagal memuat hasil pencarian. Pastikan backend berjalan di http://localhost:8000"
      );
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleResultClick = (docId) => {
    api
      .getDocument(docId)
      .then(setSelectedDoc)
      .catch(() => {
        setError("Gagal memuat detail dokumen.");
      });
  };

  const hasResults =
    searchedQuery && (results.bm25.length > 0 || results.sbert.length > 0);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-ink-900/50 px-5 py-10 shadow-panel sm:px-8 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_24rem_at_50%_-10%,rgba(56,189,248,0.16),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-10 h-52 w-52 rounded-full bg-violet-500/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-4xl text-center">
          <span className="eyebrow justify-center">
            <Zap size={13} strokeWidth={2} aria-hidden="true" />
            Pencarian Gadget
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">
            Temukan gadget yang tepat.
            <span className="text-gradient"> Bandingkan dua mesin.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Telusuri 900 review gadget Indonesia dan lihat langsung perbedaan
            hasil Okapi BM25 dengan Sentence-BERT dalam satu tampilan.
          </p>

          <div className="mx-auto mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            {HERO_STATS.map((stat) => (
              <div key={stat.label} className="flex items-baseline gap-2">
                <span className="font-mono text-lg font-bold text-white">
                  {stat.value}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 text-left">
            <SearchBar
              value={query}
              onChange={setQuery}
              onSearch={handleSearch}
              loading={loading}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="break-words rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <AnimatePresence mode="wait">
        {searchedQuery ? (
          <motion.section
            key={`results-${searchedQuery}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
            aria-busy={loading}
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">Hasil pencarian</p>
                <h2 className="mt-1 break-words font-display text-xl font-bold text-white sm:text-2xl">
                  &ldquo;{searchedQuery}&rdquo;
                </h2>
              </div>
              <span className="chip">
                <Database size={12} strokeWidth={1.8} aria-hidden="true" />
                {results.bm25.length + results.sbert.length} baris hasil
              </span>
            </div>

            {hasResults && !loading && (
              <AnalysisStrip
                query={searchedQuery}
                bm25Results={results.bm25}
                sbertResults={results.sbert}
              />
            )}

            <SplitView
              bm25Results={results.bm25}
              sbertResults={results.sbert}
              bm25Latency={latency.bm25}
              sbertLatency={latency.sbert}
              query={searchedQuery}
              onResultClick={handleResultClick}
              loading={loading}
            />
          </motion.section>
        ) : (
          <motion.section
            key="empty"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="grid gap-4 md:grid-cols-3"
          >
            {ENGINE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className={`panel panel-hover relative overflow-hidden bg-gradient-to-br ${card.tone} p-5`}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span
                      className={`icon-tile h-10 w-10 ring-1 ring-inset ${card.ring} ${card.iconTone}`}
                    >
                      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {card.description}
                  </p>
                </article>
              );
            })}
          </motion.section>
        )}
      </AnimatePresence>

      <SpecsModal document={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
}
