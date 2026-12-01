import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Gauge,
  Info,
  Loader2,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api.js";
import { aggregateByType, perQueryDelta } from "../utils/analytics.js";
import MetricsTable from "../components/MetricsTable.jsx";
import MetricsBarChart from "../components/MetricsBarChart.jsx";
import { EVALUATION_QUERIES, getEvaluationQueryMeta } from "../data/evaluationQueries.js";

const CHART_TONE = {
  bm25: "#fbbf24",
  sbert: "#818cf8",
  gain: "#34d399",
  loss: "#a78bfa",
};

const RADAR_METRICS = [
  { key: "mean_p5", label: "P@5" },
  { key: "mean_p10", label: "P@10" },
  { key: "mean_r5", label: "R@5" },
  { key: "mean_r10", label: "R@10" },
  { key: "mean_f1_5", label: "F1@5" },
  { key: "mean_f1_10", label: "F1@10" },
  { key: "map", label: "MAP" },
];

const TYPE_METRICS = [
  { key: "p@5", label: "P@5" },
  { key: "r@5", label: "R@5" },
  { key: "f1@5", label: "F1@5" },
  { key: "ap", label: "AP" },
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

function StatCard({ label, value, caption, icon: Icon, tone, badge }) {
  return (
    <div className="panel panel-hover relative overflow-hidden p-5">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl ${tone.glow}`}
      />
      <div className="relative flex items-start justify-between gap-2">
        <span className={`icon-tile h-9 w-9 ${tone.icon}`}>
          <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
        </span>
        {badge ? (
          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
            {badge}
          </span>
        ) : null}
      </div>
      <p className="relative mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
        {label}
      </p>
      <p className="stat-value relative mt-1">{value}</p>
      <p className="relative mt-1 text-xs text-slate-500">{caption}</p>
    </div>
  );
}

function queryTypeClass(type) {
  if (type === "Eksak") {
    return "border border-sky-400/25 bg-sky-400/10 text-sky-300";
  }
  if (type === "Semantik") {
    return "border border-violet-400/25 bg-violet-400/10 text-violet-300";
  }
  return "border border-white/10 bg-white/[0.04] text-slate-400";
}

function ScoreBar({ value, tone }) {
  const numeric = Number(value);
  const percent = Number.isFinite(numeric)
    ? Math.min(100, Math.max(0, numeric * 100))
    : 0;
  return (
    <div className="inline-flex items-center gap-2">
      <span className="font-mono text-sm text-slate-100">
        {Number.isFinite(numeric) ? numeric.toFixed(3) : "-"}
      </span>
      <span
        className="hidden h-1 w-14 overflow-hidden rounded-full bg-white/10 sm:block"
        aria-hidden="true"
      >
        <span
          className={`score-bar-fill block h-full rounded-full ${tone}`}
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  );
}

function TypeComparisonChart({ title, bucket, animate }) {
  const data = TYPE_METRICS.map(({ key, label }) => ({
    metric: label,
    bm25: Number((bucket.bm25[key] ?? 0).toFixed(3)),
    sbert: Number((bucket.sbert[key] ?? 0).toFixed(3)),
  }));

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">{title}</h3>
          <p className="text-[11px] text-slate-500">
            Rata-rata {bucket.count} kueri uji
          </p>
        </div>
        <span
          className={`badge ${
            title.includes("Eksak")
              ? "border-sky-400/25 bg-sky-400/10 text-sky-300"
              : "border-violet-400/25 bg-violet-400/10 text-violet-300"
          }`}
        >
          {title.includes("Eksak") ? "Istilah teknis" : "Bahasa alami"}
        </span>
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
            <XAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 1]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip {...tooltipProps} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="bm25" name="BM25" fill={CHART_TONE.bm25} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={animate} animationDuration={450} />
            <Bar dataKey="sbert" name="S-BERT" fill={CHART_TONE.sbert} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={animate} animationDuration={450} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function DeltaTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  const positive = item.delta > 1e-9;
  const negative = item.delta < -1e-9;
  const valueColor = positive
    ? CHART_TONE.gain
    : negative
      ? CHART_TONE.loss
      : "#94a3b8";
  const verdict = positive
    ? "(BM25 lebih baik)"
    : negative
      ? "(S-BERT lebih baik)"
      : "(seimbang)";
  return (
    <div style={{ ...tooltipStyle, padding: "10px 12px", maxWidth: "280px" }}>
      <p style={{ margin: 0, color: "#94a3b8", fontSize: 11, fontWeight: 600 }}>
        {item.queryId} &middot; {item.label}
      </p>
      <p
        style={{
          margin: "4px 0 0",
          fontFamily: "JetBrains Mono, monospace",
          fontWeight: 700,
          fontSize: 13,
          color: valueColor,
        }}
      >
        {positive ? "+" : ""}
        {item.delta.toFixed(3)} {verdict}
      </p>
    </div>
  );
}

function DeltaChart({ deltas, animate }) {
  return (
    <div className="panel overflow-hidden">
      <div className="border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <h2 className="font-display text-base font-bold text-white">
          Selisih P@5 per Kueri
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          P@5 BM25 dikurangi P@5 S-BERT. Hijau berarti BM25 lebih baik, ungu
          berarti S-BERT lebih baik, dan nilai 0 berarti seimbang.
        </p>
      </div>
      <div className="px-2 py-3 sm:px-4">
        <div style={{ height: deltas.length * 26 + 40 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deltas} layout="vertical" margin={{ top: 4, right: 24, left: 30, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" horizontal={false} />
              <XAxis type="number" domain={[-1, 1]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                type="category"
                dataKey="queryId"
                width={44}
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<DeltaTooltip />}
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
              />
              <ReferenceLine x={0} stroke="rgba(255,255,255,0.25)" />
              <Bar dataKey="delta" maxBarSize={14} isAnimationActive={animate} animationDuration={450}>
                {deltas.map((entry) => (
                  <Cell
                    key={entry.queryId}
                    fill={entry.delta >= 0 ? CHART_TONE.gain : CHART_TONE.loss}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function RadarComparison({ bm25, sbert, animate }) {
  const data = RADAR_METRICS.map(({ key, label }) => ({
    metric: label,
    bm25: Number((Number(bm25[key]) || 0).toFixed(3)),
    sbert: Number((Number(sbert[key]) || 0).toFixed(3)),
  }));

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-1">
        <h2 className="font-display text-base font-bold text-white">
          Profil Metrik Radar
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Tujuh metrik rata-rata pada skala 0-1 untuk kedua mesin.
        </p>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="rgba(255,255,255,0.1)" />
            <PolarAngleAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Radar name="BM25" dataKey="bm25" stroke={CHART_TONE.bm25} fill={CHART_TONE.bm25} fillOpacity={0.25} isAnimationActive={animate} animationDuration={450} />
            <Radar name="S-BERT" dataKey="sbert" stroke={CHART_TONE.sbert} fill={CHART_TONE.sbert} fillOpacity={0.25} isAnimationActive={animate} animationDuration={450} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Tooltip {...tooltipProps} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ExplorerResults({ results, relevantIds, engine, loading }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
        <Loader2 size={14} strokeWidth={2} className="animate-spin" aria-hidden="true" />
        Memuat hasil kueri...
      </div>
    );
  }
  if (!results.length) {
    return <p className="py-3 text-xs text-slate-500">Tidak ada hasil.</p>;
  }
  return (
    <ul className="space-y-1.5">
      {results.map((item, index) => {
        const relevant = relevantIds.has(item.id);
        return (
          <li
            key={item.id}
            className="panel-soft flex items-start gap-2 px-3 py-2 text-xs"
          >
            <span className="mt-0.5 font-mono text-[10px] text-slate-500">
              #{index + 1}
            </span>
            <span className="min-w-0 flex-1 break-words text-slate-300">
              {item.title}
            </span>
            {relevant ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                <CheckCircle2 size={11} strokeWidth={2} aria-hidden="true" />
                Relevan
              </span>
            ) : (
              <span className="shrink-0 font-mono text-[10px] text-slate-600">
                {engine === "sbert" ? item.score?.toFixed(3) : item.score?.toFixed(2)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function EvaluationDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedQuery, setExpandedQuery] = useState(null);
  const [explorer, setExplorer] = useState({});
  const prefersReduced = useReducedMotion();
  const animate = !prefersReduced;

  const fetchEvaluation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getEvaluation();
      setData(result);
    } catch (err) {
      setError(
        "Gagal memuat data evaluasi. Pastikan backend berjalan di http://localhost:8000"
      );
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvaluation();
  }, [fetchEvaluation]);

  const toggleExplorer = useCallback(
    async (queryId, queryText) => {
      if (expandedQuery === queryId) {
        setExpandedQuery(null);
        return;
      }
      setExpandedQuery(queryId);
      if (explorer[queryId]) return;
      setExplorer((prev) => ({
        ...prev,
        [queryId]: { loading: true, bm25: [], sbert: [] },
      }));
      try {
        const result = await api.searchGadgets({
          q: queryText,
          algo: "both",
          top_k: 5,
        });
        setExplorer((prev) => ({
          ...prev,
          [queryId]: {
            loading: false,
            bm25: result.bm25?.results || [],
            sbert: result.sbert?.results || [],
          },
        }));
      } catch (err) {
        setExplorer((prev) => ({
          ...prev,
          [queryId]: { loading: false, bm25: [], sbert: [], failed: true },
        }));
        console.error(err);
      }
    },
    [expandedQuery, explorer]
  );

  if (loading) {
    return (
      <section className="panel flex min-h-[320px] flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/10 border-b-sky-400" />
          <p className="text-sm text-slate-400">Memuat data evaluasi...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel border border-red-400/25 bg-red-500/10 p-6 text-red-200">
        <div className="mb-2 flex items-center gap-2">
          <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="font-semibold">Gagal memuat evaluasi</span>
        </div>
        <p className="text-sm text-red-200/80">{error}</p>
        <button
          onClick={fetchEvaluation}
          className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-300 hover:underline"
        >
          Coba lagi
        </button>
      </section>
    );
  }

  const bm25 = data.bm25 || {};
  const sbert = data.sbert || {};
  const testQueriesCount = data.test_queries_count || 0;
  const bm25Rows = bm25.per_query_results || [];
  const sbertRows = sbert.per_query_results || [];
  const sbertByQuery = new Map(
    sbertRows.map((row, index) => [row.query_id || `index-${index}`, row])
  );
  const bm25Map = Number(bm25.map ?? 0);
  const sbertMap = Number(sbert.map ?? 0);
  const mapLeader =
    bm25Map === sbertMap ? null : bm25Map > sbertMap ? "bm25" : "sbert";

  const metaByQuery = Object.fromEntries(
    Object.entries(EVALUATION_QUERIES).map(([id, meta]) => [
      id,
      { text: meta.text, type: meta.type },
    ])
  );
  const typeBuckets = aggregateByType(bm25Rows, sbertRows, metaByQuery);
  const deltas = perQueryDelta(bm25Rows, sbertRows, metaByQuery);
  const groundTruth = data.ground_truth || {};

  return (
    <section className="space-y-6">
      <div>
        <p className="eyebrow">
          <BarChart3 size={13} strokeWidth={2} aria-hidden="true" />
          Dashboard Evaluasi
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Evaluasi IR
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
          Bandingkan metrik evaluasi Okapi BM25 dan Sentence-BERT pada{" "}
          {testQueriesCount} kueri uji dengan ground truth yang sama.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="MAP BM25"
          value={bm25Map.toFixed(3)}
          caption="0-1, makin tinggi makin baik"
          icon={Trophy}
          tone={{
            icon: "text-amber-300",
            glow: "bg-amber-400/15",
          }}
          badge={mapLeader === "bm25" ? "Tertinggi" : null}
        />
        <StatCard
          label="MAP S-BERT"
          value={sbertMap.toFixed(3)}
          caption="0-1, makin tinggi makin baik"
          icon={Sparkles}
          tone={{
            icon: "text-indigo-300",
            glow: "bg-indigo-400/15",
          }}
          badge={mapLeader === "sbert" ? "Tertinggi" : null}
        />
        <StatCard
          label="Latency BM25"
          value={`${(bm25.avg_latency_ms ?? 0).toFixed(2)} ms`}
          caption="Rata-rata per kueri"
          icon={Timer}
          tone={{
            icon: "text-sky-300",
            glow: "bg-sky-400/15",
          }}
        />
        <StatCard
          label="Latency S-BERT"
          value={`${(sbert.avg_latency_ms ?? 0).toFixed(2)} ms`}
          caption="Rata-rata per kueri"
          icon={Gauge}
          tone={{
            icon: "text-violet-300",
            glow: "bg-violet-400/15",
          }}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="panel-soft flex gap-3 p-4 text-sm text-slate-400">
          <span className="icon-tile h-8 w-8 shrink-0 text-amber-300">
            <Info size={14} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <p>
            <span className="font-semibold text-slate-200">BM25:</span> skor
            leksikal tidak dibatasi. Perbandingan adil dilakukan lewat MAP/P@K
            (0-1), bukan angka skor mentah.
          </p>
        </div>
        <div className="panel-soft flex gap-3 p-4 text-sm text-slate-400">
          <span className="icon-tile h-8 w-8 shrink-0 text-indigo-300">
            <Info size={14} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <p>
            <span className="font-semibold text-slate-200">Sentence-BERT:</span>{" "}
            cosine similarity 0-1. Nilai 0,87 berarti vektor kueri dan dokumen
            sangat mirip.
          </p>
        </div>
      </div>

      <MetricsTable data={data} />
      <MetricsBarChart data={data} />

      <div className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Eksak vs Semantik
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Narasi utama perbandingan: kueri eksak menargetkan istilah teknis,
            kueri semantik menargetkan kebutuhan bahasa alami.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TypeComparisonChart title="Kueri Eksak" bucket={typeBuckets.Eksak} animate={animate} />
          <TypeComparisonChart title="Kueri Semantik" bucket={typeBuckets.Semantik} animate={animate} />
        </div>
      </div>

      <RadarComparison bm25={bm25} sbert={sbert} animate={animate} />

      {deltas.length > 0 && <DeltaChart deltas={deltas} animate={animate} />}

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Inspeksi Per Kueri
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Klik baris untuk memuat top-5 hasil kedua mesin beserta penanda
              dokumen relevan dari ground truth.
            </p>
          </div>
          <span className="chip">{bm25Rows.length} kueri uji</span>
        </div>

        <div className="overflow-x-auto">
          <table className="table-dark min-w-[900px]">
            <thead>
              <tr>
                <th>Kueri</th>
                <th>Tipe</th>
                <th>P@5 BM25</th>
                <th>P@5 S-BERT</th>
                <th>Latency BM25 (ms)</th>
                <th>Latency S-BERT (ms)</th>
              </tr>
            </thead>
            <tbody>
              {bm25Rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Data per kueri tidak tersedia.
                  </td>
                </tr>
              ) : (
                bm25Rows.map((row, index) => {
                  const queryId =
                    row.query_id || `q${String(index + 1).padStart(2, "0")}`;
                  const sbertRow =
                    sbertByQuery.get(row.query_id) || sbertRows[index] || {};
                  const meta = getEvaluationQueryMeta(queryId, row);
                  const expanded = expandedQuery === queryId;
                  const explorerState = explorer[queryId];
                  const relevantIds = new Set(groundTruth[queryId] || []);

                  return (
                    <ExplorableRow
                      key={queryId}
                      queryId={queryId}
                      meta={meta}
                      row={row}
                      sbertRow={sbertRow}
                      expanded={expanded}
                      explorerState={explorerState}
                      relevantIds={relevantIds}
                      onToggle={() => toggleExplorer(queryId, meta.text)}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ExplorableRow({
  queryId,
  meta,
  row,
  sbertRow,
  expanded,
  explorerState,
  relevantIds,
  onToggle,
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className={`cursor-pointer transition-colors hover:bg-white/[0.03] ${
          expanded ? "bg-white/[0.04]" : ""
        }`}
        aria-expanded={expanded}
      >
        <td>
          <div className="flex items-center gap-1.5">
            <ChevronDown
              size={13}
              strokeWidth={2}
              className={`shrink-0 text-slate-500 transition-transform ${
                expanded ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                {queryId}
              </div>
              <div className="mt-0.5 min-w-[220px] max-w-[320px] text-sm font-medium text-slate-200">
                {meta.text}
              </div>
            </div>
          </div>
        </td>
        <td>
          <span className={`badge ${queryTypeClass(meta.type)}`}>
            {meta.type}
          </span>
        </td>
        <td>
          <ScoreBar value={row["p@5"]} tone="bg-amber-400" />
        </td>
        <td>
          <ScoreBar value={sbertRow["p@5"]} tone="bg-indigo-400" />
        </td>
        <td className="font-mono text-xs text-slate-300">
          {row.latency_ms?.toFixed(2) ?? "-"}
        </td>
        <td className="font-mono text-xs text-slate-300">
          {sbertRow.latency_ms?.toFixed(2) ?? "-"}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={6} className="bg-white/[0.02] p-4 sm:px-6">
            {explorerState?.failed ? (
              <p className="py-2 text-xs text-red-300">
                Gagal memuat hasil kueri. Jalankan backend lalu coba lagi.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                    Top-5 Okapi BM25
                  </p>
                  <ExplorerResults
                    results={explorerState?.bm25 || []}
                    relevantIds={relevantIds}
                    engine="bm25"
                    loading={!explorerState || explorerState.loading}
                  />
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-300">
                    Top-5 Sentence-BERT
                  </p>
                  <ExplorerResults
                    results={explorerState?.sbert || []}
                    relevantIds={relevantIds}
                    engine="sbert"
                    loading={!explorerState || explorerState.loading}
                  />
                </div>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
