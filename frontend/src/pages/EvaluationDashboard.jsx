import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Gauge,
  Info,
  RefreshCw,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import { api } from "../services/api.js";
import MetricsTable from "../components/MetricsTable.jsx";
import MetricsBarChart from "../components/MetricsBarChart.jsx";
import { getEvaluationQueryMeta } from "../data/evaluationQueries.js";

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
          className={`block h-full rounded-full ${tone}`}
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  );
}

export default function EvaluationDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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
          <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
          Muat ulang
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

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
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
        <button
          onClick={fetchEvaluation}
          className="btn-ghost flex shrink-0 items-center gap-2 self-start sm:self-auto"
          title="reload evaluation data"
        >
          <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
          <span className="text-sm font-medium">Muat Ulang</span>
        </button>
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

      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Inspeksi Per Kueri
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kueri eksak menargetkan istilah teknis; kueri semantik
              menargetkan kebutuhan dalam bahasa alami.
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

                  return (
                    <tr key={queryId}>
                      <td>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                          {queryId}
                        </div>
                        <div className="mt-0.5 min-w-[220px] max-w-[320px] text-sm font-medium text-slate-200">
                          {meta.text}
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
                        <ScoreBar
                          value={sbertRow["p@5"]}
                          tone="bg-indigo-400"
                        />
                      </td>
                      <td className="font-mono text-xs text-slate-300">
                        {row.latency_ms?.toFixed(2) ?? "-"}
                      </td>
                      <td className="font-mono text-xs text-slate-300">
                        {sbertRow.latency_ms?.toFixed(2) ?? "-"}
                      </td>
                    </tr>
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
