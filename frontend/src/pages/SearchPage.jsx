import { useCallback, useState } from "react";
import {
  ArrowRight,
  Cpu,
  Database,
  Layers,
  Sparkles,
  Zap,
} from "lucide-react";
import { api } from "../services/api.js";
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
    icon: Layers,
    title: "Split View",
    tag: "Perbandingan",
    tone: "from-sky-400/[0.12] via-sky-400/[0.04] to-transparent",
    iconTone: "text-sky-300",
    ring: "ring-sky-400/20",
    description:
      "Menampilkan hasil kedua mesin berdampingan lengkap dengan skor, latensi, dan ekspor JSON.",
  },
];

const WORKFLOW_STEPS = [
  {
    title: "Kueri masuk",
    description: "Kata kunci atau kalimat alami dikirim ke API.",
  },
  {
    title: "Preprocessing",
    description: "Tokenisasi, stemming Sastrawi, dan normalisasi teks.",
  },
  {
    title: "Peringkat ganda",
    description: "BM25 dan Sentence-BERT memberi peringkat terpisah.",
  },
  {
    title: "Hasil berdampingan",
    description: "Skor, latensi, dan detail spesifikasi bisa dibandingkan.",
  },
];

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

      {searchedQuery ? (
        <section className="space-y-4" aria-busy={loading}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow">Hasil pencarian</p>
              <h2 className="mt-1 break-words font-display text-xl font-bold text-white sm:text-2xl">
                &ldquo;{searchedQuery}&rdquo;
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip">
                <Database size={12} strokeWidth={1.8} aria-hidden="true" />
                {results.bm25.length + results.sbert.length} baris hasil
              </span>
              <span className="chip">
                <Layers size={12} strokeWidth={1.8} aria-hidden="true" />
                Split View
              </span>
            </div>
          </div>

          <SplitView
            bm25Results={results.bm25}
            sbertResults={results.sbert}
            bm25Latency={latency.bm25}
            sbertLatency={latency.sbert}
            query={searchedQuery}
            onResultClick={handleResultClick}
          />
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-3">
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
        </section>
      )}

      {!searchedQuery && (
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Alur pencarian
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Dari kueri mentah sampai perbandingan hasil.
              </p>
            </div>
            <span className="chip">
              <ArrowRight size={12} strokeWidth={1.8} aria-hidden="true" />
              4 tahap
            </span>
          </div>
          <ol className="grid gap-px bg-white/[0.05] sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="group bg-ink-900/80 p-5 transition-colors hover:bg-white/[0.04]"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] font-mono text-[11px] font-bold text-sky-300">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-slate-100">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <SpecsModal document={selectedDoc} onClose={() => setSelectedDoc(null)} />
    </div>
  );
}
