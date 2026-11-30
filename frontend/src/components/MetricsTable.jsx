const METRIC_ROWS = [
  { key: "mean_p5", label: "P@5" },
  { key: "mean_p10", label: "P@10" },
  { key: "mean_r5", label: "R@5" },
  { key: "mean_r10", label: "R@10" },
  { key: "mean_f1_5", label: "F1@5" },
  { key: "mean_f1_10", label: "F1@10" },
  { key: "map", label: "MAP" },
  { key: "avg_latency_ms", label: "Latency (ms)" },
];

const RELEVANCE_ROWS = METRIC_ROWS.filter(
  (row) => row.key !== "avg_latency_ms"
);

export default function MetricsTable({ data }) {
  const bm25 = data?.bm25 || {};
  const sbert = data?.sbert || {};
  const bm25RelevanceWins = RELEVANCE_ROWS.filter(
    (row) => Number(bm25[row.key] ?? 0) > Number(sbert[row.key] ?? 0)
  ).length;

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            Perbandingan Metrik Evaluasi
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Okapi BM25 vs Sentence-BERT pada ground truth yang sama.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            BM25 {bm25RelevanceWins}/{RELEVANCE_ROWS.length}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-300">
            S-BERT {RELEVANCE_ROWS.length - bm25RelevanceWins}/{RELEVANCE_ROWS.length}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="table-dark min-w-[480px]">
          <thead>
            <tr>
              <th>Metrik</th>
              <th>Okapi BM25</th>
              <th>Sentence-BERT</th>
            </tr>
          </thead>
          <tbody>
            {METRIC_ROWS.map((row) => {
              const isLatency = row.key === "avg_latency_ms";
              const bm25Value = Number(bm25[row.key] ?? 0);
              const sbertValue = Number(sbert[row.key] ?? 0);
              const bm25Wins = isLatency
                ? bm25Value < sbertValue
                : bm25Value > sbertValue;
              const sbertWins = isLatency
                ? sbertValue < bm25Value
                : sbertValue > bm25Value;
              const format = (value) =>
                isLatency ? value.toFixed(2) : value.toFixed(3);

              return (
                <tr key={row.key}>
                  <td className="font-medium text-slate-400">{row.label}</td>
                  <td>
                    <span
                      className={`inline-flex items-center gap-2 font-mono ${
                        bm25Wins
                          ? "rounded-md bg-amber-400/[0.08] px-2 py-0.5 font-semibold text-amber-200"
                          : "text-slate-300"
                      }`}
                    >
                      {format(bm25Value)}
                      {bm25Wins && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-amber-300"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`inline-flex items-center gap-2 font-mono ${
                        sbertWins
                          ? "rounded-md bg-indigo-400/[0.08] px-2 py-0.5 font-semibold text-indigo-200"
                          : "text-slate-300"
                      }`}
                    >
                      {format(sbertValue)}
                      {sbertWins && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-indigo-300"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
