import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const METRIC_SERIES = [
  { key: "map", label: "MAP" },
  { key: "mean_p5", label: "P@5" },
  { key: "mean_r5", label: "R@5" },
  { key: "mean_f1_5", label: "F1@5" },
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/95 px-3 py-2 shadow-panel backdrop-blur">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <p key={entry.dataKey} className="flex items-center gap-2 text-xs">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <span className="text-slate-400">{entry.name}</span>
            <span className="ml-auto font-mono font-semibold text-slate-100">
              {Number(entry.value).toFixed(3)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

export default function MetricsBarChart({ data }) {
  const bm25 = data?.bm25 || {};
  const sbert = data?.sbert || {};

  const chartData = METRIC_SERIES.map((series) => ({
    metric: series.label,
    "Okapi BM25": bm25[series.key] ?? 0,
    "Sentence-BERT": sbert[series.key] ?? 0,
  }));

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            Visualisasi Perbandingan Metrik
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Skor relevansi ternormalisasi pada rentang 0 sampai 1.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider">
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="h-2 w-2 rounded-sm bg-amber-400" />
            BM25
          </span>
          <span className="inline-flex items-center gap-1.5 text-indigo-300">
            <span className="h-2 w-2 rounded-sm bg-indigo-400" />
            S-BERT
          </span>
        </div>
      </div>

      <div className="h-64 w-full px-2 pb-2 pt-4 sm:h-80 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} barGap={6}>
            <defs>
              <linearGradient id="bm25Fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.35} />
              </linearGradient>
              <linearGradient id="sbertFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a5b4fc" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#6366f1" stopOpacity={0.35} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 6"
              stroke="rgba(148,163,184,0.12)"
              vertical={false}
            />
            <XAxis
              dataKey="metric"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={{ stroke: "rgba(148,163,184,0.18)" }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 1]}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={34}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: "rgba(148,163,184,0.06)" }}
            />
            <Legend
              wrapperStyle={{
                color: "#94a3b8",
                fontSize: 11,
                paddingTop: 8,
              }}
            />
            <Bar
              dataKey="Okapi BM25"
              fill="url(#bm25Fill)"
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
            <Bar
              dataKey="Sentence-BERT"
              fill="url(#sbertFill)"
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="border-t border-white/[0.06] px-5 py-3 text-center text-xs text-slate-500 sm:px-6">
        MAP mengukur presisi rata-rata; P@5, R@5, dan F1@5 mengukur kualitas
        lima hasil teratas.
      </p>
    </section>
  );
}
