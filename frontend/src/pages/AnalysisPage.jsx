import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CalendarRange,
  Database,
  FileText,
  Gauge,
  Layers,
  Loader2,
  Scissors,
  SlidersHorizontal,
  Tags,
  Workflow,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api.js";

const PIE_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#fbbf24",
  "#34d399",
  "#f472b6",
  "#fb923c",
  "#22d3ee",
];

const PIPELINE_STAGES = [
  {
    key: "raw",
    label: "Kueri mentah",
    description: "Input pengguna dikirim apa adanya ke API.",
    icon: FileText,
  },
  {
    key: "cleaned",
    label: "Normalisasi",
    description: "Huruf kecil dan tanda baca dibuang.",
    icon: Scissors,
  },
  {
    key: "tokens",
    label: "Tokenisasi",
    description: "Teks dipecah menjadi token kata.",
    icon: Layers,
  },
  {
    key: "without_stopwords",
    label: "Stopword",
    description: "Kata umum Bahasa Indonesia dibuang.",
    icon: Tags,
  },
  {
    key: "stemmed",
    label: "Stemming",
    description: "Sastrawi mengembalikan kata ke akarnya.",
    icon: Workflow,
  },
];

const tooltipStyle = {
  backgroundColor: "rgba(10,14,26,0.95)",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "0.75rem",
  fontSize: "12px",
  color: "#e2e8f0",
};

// Recharts renders tooltip item text with a default grey that disappears on
// the dark content box, so the item and label colors must be explicit.
const tooltipProps = {
  contentStyle: tooltipStyle,
  itemStyle: { color: "#e2e8f0" },
  labelStyle: { color: "#94a3b8", fontWeight: 600 },
};

function KpiCard({ label, value, caption, icon: Icon, tone }) {
  return (
    <div className="panel panel-hover relative overflow-hidden p-5">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl ${tone.glow}`}
      />
      <span className={`icon-tile relative h-9 w-9 ${tone.icon}`}>
        <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="relative mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
        {label}
      </p>
      <p className="stat-value relative mt-1">{value}</p>
      <p className="relative mt-1 text-xs text-slate-500">{caption}</p>
    </div>
  );
}

function SourceDistribution({ sources }) {
  const data = sources.map((source) => ({
    name: source.name,
    dokumen: source.count,
  }));
  return (
    <div className="panel p-4 sm:p-5">
      <h3 className="font-display text-sm font-bold text-white">
        Distribusi portal sumber
      </h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Jumlah dokumen per portal review.
      </p>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
            <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              width={104}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip {...tooltipProps} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Bar dataKey="dokumen" fill="#38bdf8" radius={[0, 6, 6, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function CategoryDonut({ categories }) {
  const data = categories.map((category) => ({
    name: category.name,
    value: category.count,
  }));
  return (
    <div className="panel p-4 sm:p-5">
      <h3 className="font-display text-sm font-bold text-white">
        Komposisi kategori gadget
      </h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Tujuh kategori dari 900 dokumen.
      </p>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="52%"
              outerRadius="82%"
              paddingAngle={2}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Tooltip {...tooltipProps} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function MonthlyTimeline({ monthly }) {
  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <h2 className="font-display text-base font-bold text-white">
          Timeline publikasi korpus
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Jumlah review per bulan; korpus menjangkau satu dekade perkembangan
          gadget Indonesia.
        </p>
      </div>
      <div className="px-2 py-3 sm:px-4">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthly} margin={{ top: 8, right: 16, left: -14, bottom: 0 }}>
              <defs>
                <linearGradient id="monthlyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
              <XAxis
                dataKey="month"
                minTickGap={48}
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipProps} cursor={{ stroke: "rgba(255,255,255,0.2)" }} />
              <Area
                type="monotone"
                dataKey="count"
                name="dokumen"
                stroke="#38bdf8"
                strokeWidth={2}
                fill="url(#monthlyFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function TopTerms({ topTerms }) {
  const [mode, setMode] = useState("df");
  const dataKey = mode === "df" ? "df" : "tf";
  const data = topTerms.map((term) => ({
    term: term.term,
    value: term[dataKey],
  }));

  // Quantity-encoding gradient: normalize across the actual value range so
  // the longest bar is the darkest violet and the shortest is the lightest,
  // instead of clustering every bar in the top slice of the ramp.
  const values = data.map((entry) => entry.value);
  const maxValue = Math.max(...values, 0);
  const minValue = Math.min(...values, maxValue);
  const span = maxValue - minValue;
  const lightShade = [196, 181, 253];
  const darkShade = [76, 29, 149];
  const shadeFor = (value) => {
    const ratio = span > 0 ? (value - minValue) / span : 1;
    const channel = (from, to) =>
      Math.round(from + (to - from) * ratio);
    return `rgb(${channel(lightShade[0], darkShade[0])}, ${channel(
      lightShade[1],
      darkShade[1]
    )}, ${channel(lightShade[2], darkShade[2])})`;
  };

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            20 term teratas inverted index
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            DF = jumlah dokumen yang memuat term; TF = total kemunculan term.
          </p>
        </div>
        <div
          className="inline-flex rounded-lg border border-white/10 bg-white/[0.03] p-0.5"
          role="group"
          aria-label="Mode top term"
        >
          {[
            { id: "df", label: "Document freq" },
            { id: "tf", label: "Total freq" },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
              className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition-all ${
                mode === option.id
                  ? "bg-sky-400/15 text-sky-200 ring-1 ring-inset ring-sky-300/25"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="px-2 py-3 sm:px-4">
        <div className="h-[560px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 32, left: 24, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
              <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="term"
                width={96}
                interval={0}
                tick={{ fill: "#94a3b8", fontSize: 11, fontFamily: "JetBrains Mono" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip {...tooltipProps} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              <Bar dataKey="value" radius={[0, 5, 5, 0]} maxBarSize={14}>
                {data.map((entry) => (
                  <Cell key={entry.term} fill={shadeFor(entry.value)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function PipelineLab() {
  const [query, setQuery] = useState("HP baterai tahan lama");
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // Increments per successful analysis so the stage cards remount and the
  // staggered entrance replays, making the pipeline progress visible.
  const [runId, setRunId] = useState(0);

  const analyze = useCallback(async (value) => {
    if (!value.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAnalysis(value.trim());
      setPipeline(data);
      setRunId((current) => current + 1);
    } catch (err) {
      setError("Gagal menganalisis kueri. Pastikan backend berjalan.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    analyze("HP baterai tahan lama");
  }, [analyze]);

  const stageValue = (key) => {
    if (!pipeline) return "";
    if (key === "raw") return pipeline.raw;
    const value = pipeline.stages?.[key];
    return Array.isArray(value) ? value.join(" ") : value || "";
  };

  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <h2 className="font-display text-base font-bold text-white">
          Laboratorium pipeline preprocessing
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Masukkan kueri apa pun dan lihat setiap tahap Sastrawi yang dipakai
          mesin pencari.
        </p>
      </div>
      <div className="space-y-4 p-5 sm:px-6">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            analyze(query);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tulis kueri Bahasa Indonesia"
            aria-label="Kueri untuk laboratorium pipeline"
            className="input-field flex-1"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="btn-primary shrink-0 text-sm disabled:pointer-events-none disabled:opacity-60"
          >
            {loading ? (
              <Loader2 size={15} strokeWidth={2} className="mr-2 animate-spin" aria-hidden="true" />
            ) : (
              <Workflow size={15} strokeWidth={1.8} className="mr-2" aria-hidden="true" />
            )}
            Analisis
          </button>
        </form>

        {error && (
          <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
            {error}
          </p>
        )}

        <ol className="grid gap-3 md:grid-cols-5">
          {PIPELINE_STAGES.map((stage, index) => {
            const Icon = stage.icon;
            return (
              <motion.li
                key={`${runId}-${stage.key}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: index * 0.12 }}
                className="panel-soft relative p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="icon-tile h-8 w-8 text-sky-300">
                    <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[10px] text-slate-600">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                  {stage.label}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {stage.description}
                </p>
                <p className="mt-2 break-words rounded-lg bg-white/[0.04] px-2 py-1.5 font-mono text-[11px] text-sky-200">
                  {stageValue(stage.key) || "-"}
                </p>
                {index < PIPELINE_STAGES.length - 1 && (
                  <ArrowRight
                    size={14}
                    strokeWidth={2}
                    className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 text-slate-600 md:block"
                    aria-hidden="true"
                  />
                )}
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getCorpusStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            "Gagal memuat statistik korpus. Pastikan backend berjalan di http://localhost:8000"
          );
        }
        console.error(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <section className="panel flex min-h-[320px] flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/10 border-b-sky-400" />
          <p className="text-sm text-slate-400">Memuat statistik korpus...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel border border-red-400/25 bg-red-500/10 p-6 text-red-200">
        <div className="mb-2 flex items-center gap-2">
          <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="font-semibold">Gagal memuat analisis</span>
        </div>
        <p className="text-sm text-red-200/80">{error}</p>
      </section>
    );
  }

  const vocabulary = stats.vocabulary;
  const bm25 = stats.bm25;

  return (
    <section className="space-y-6">
      <div>
        <p className="eyebrow">
          <Database size={13} strokeWidth={2} aria-hidden="true" />
          Analisis Korpus
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Analisis Korpus &amp; Metodologi
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
          Profil {stats.n_docs} dokumen dari {stats.sources.length} portal,
          struktur kosakata inverted index, dan parameter ranking yang dipakai
          mesin pencari.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Dokumen terindeks"
          value={String(stats.n_docs)}
          caption={`${stats.categories.length} kategori gadget`}
          icon={Database}
          tone={{ icon: "text-sky-300", glow: "bg-sky-400/15" }}
        />
        <KpiCard
          label="Term unik"
          value={vocabulary ? vocabulary.terms.toLocaleString("id-ID") : "-"}
          caption={
            vocabulary
              ? `${vocabulary.postings.toLocaleString("id-ID")} entri posting`
              : "Index tidak tersedia"
          }
          icon={Layers}
          tone={{ icon: "text-violet-300", glow: "bg-violet-400/15" }}
        />
        <KpiCard
          label="Panjang dokumen rata-rata"
          value={vocabulary ? `${vocabulary.avg_doc_length_tokens} token` : "-"}
          caption="Basis avgdl untuk pembanding BM25"
          icon={Gauge}
          tone={{ icon: "text-emerald-300", glow: "bg-emerald-400/15" }}
        />
        <KpiCard
          label="Coverage spesifikasi"
          value={`${stats.spec_coverage}%`}
          caption="Dokumen dengan spesifikasi terstruktur"
          icon={SlidersHorizontal}
          tone={{ icon: "text-amber-300", glow: "bg-amber-400/15" }}
        />
        <KpiCard
          label="Rentang publikasi"
          value={
            stats.date_range.min
              ? `${stats.date_range.min.slice(0, 4)}-${stats.date_range.max.slice(0, 4)}`
              : "-"
          }
          caption={`${stats.monthly.length} bulan aktif`}
          icon={CalendarRange}
          tone={{ icon: "text-sky-300", glow: "bg-sky-400/15" }}
        />
        <KpiCard
          label="Parameter BM25"
          value={`k1 ${bm25?.k1 ?? "-"} / b ${bm25?.b ?? "-"}`}
          caption="Okapi BM25 standar Robertson-Sparck Jones"
          icon={SlidersHorizontal}
          tone={{ icon: "text-indigo-300", glow: "bg-indigo-400/15" }}
        />
      </div>

      <MonthlyTimeline monthly={stats.monthly} />

      <div className="grid gap-4 lg:grid-cols-2">
        <SourceDistribution sources={stats.sources} />
        <CategoryDonut categories={stats.categories} />
      </div>

      {vocabulary && <TopTerms topTerms={vocabulary.top_terms} />}

      {bm25 && (
        <div className="panel p-5 sm:px-6">
          <h2 className="font-display text-base font-bold text-white">
            Parameter ranking yang transparan
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            Skor Okapi BM25 dihitung dengan k1 = {bm25.k1} (saturasi frekuensi
            term), b = {bm25.b} (normalisasi panjang dokumen), dan panjang
            rata-rata dokumen avgdl = {bm25.avgdl} token pada {bm25.n_docs}{" "}
            dokumen.
          </p>
        </div>
      )}

      <PipelineLab />
    </section>
  );
}
