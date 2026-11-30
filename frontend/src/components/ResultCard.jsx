import { CalendarDays, Cpu, ExternalLink, Hash } from "lucide-react";
import { getSourceBadgeClass } from "../utils/sourceBadge.js";

export default function ResultCard({
  item,
  onResultClick,
  engine = "bm25",
  maxScore,
  rank,
}) {
  const specs = item.specs || {};
  const specEntries = Object.entries(specs);
  const visibleSpecs = specEntries.slice(0, 3);
  const hiddenSpecCount = specEntries.length - visibleSpecs.length;
  const isSemantic = engine === "sbert";
  const score = Number(item.score);
  const hasScore = Number.isFinite(score);
  const referenceMax = isSemantic
    ? 1
    : Math.max(Number(maxScore) || 0, score || 0);
  const scorePercent =
    hasScore && referenceMax > 0
      ? Math.min(100, Math.max(0, (score / referenceMax) * 100))
      : 0;
  const scoreLabel = isSemantic ? "Cosine Sim" : "BM25 Score";
  const scoreHint = isSemantic
    ? "Kemiripan kosinus 0-1; makin dekat 1, makin mirip."
    : "Skor BM25 relatif terhadap hasil teratas pada kolom ini.";
  const scoreBarClass = isSemantic ? "bg-indigo-500" : "bg-amber-500";
  const rankTone = isSemantic
    ? "border-indigo-400/25 bg-indigo-400/10 text-indigo-200"
    : "border-amber-400/25 bg-amber-400/10 text-amber-200";

  return (
    <article className="panel panel-hover group relative overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {rank ? (
          <span
            className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md border px-1 font-mono text-[11px] font-bold ${rankTone}`}
            title={`Peringkat ${rank}`}
          >
            <Hash size={9} strokeWidth={2.4} className="mr-0.5" aria-hidden="true" />
            {rank}
          </span>
        ) : null}
        <span className={getSourceBadgeClass(item.source)}>
          [{item.source || "Sumber"}]
        </span>

        <div
          className="ml-auto flex items-center gap-2"
          title={scoreHint}
          aria-label={`${scoreLabel}: ${hasScore ? score.toFixed(2) : "tidak tersedia"}`}
        >
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {scoreLabel}
            </div>
            <div className="font-mono text-sm font-bold text-slate-200">
              {hasScore ? score.toFixed(2) : "-"}
            </div>
          </div>
          <div
            className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10"
            aria-hidden="true"
          >
            <div
              className={`score-bar-fill h-full rounded-full ${scoreBarClass}`}
              style={{ width: `${scorePercent}%` }}
            />
          </div>
        </div>
      </div>

      <h3
        onClick={() => onResultClick && onResultClick(item.id)}
        className="mb-2 cursor-pointer break-words font-display text-base font-bold leading-snug text-slate-100 transition-colors group-hover:text-white hover:text-sky-300 sm:text-lg"
      >
        {item.title}
      </h3>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Cpu size={12} strokeWidth={1.6} aria-hidden="true" />
          {item.category || "Gadget"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-1.5 py-0.5 text-slate-400">
          <CalendarDays size={11} strokeWidth={1.6} aria-hidden="true" />
          {item.date || "-"}
        </span>
      </div>

      <p className="mb-4 line-clamp-3 break-words text-sm leading-relaxed text-slate-400">
        {item.snippet}
      </p>

      {visibleSpecs.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {visibleSpecs.map(([key, value]) => (
            <span key={key} className="chip max-w-full break-words">
              <span className="capitalize text-slate-500">
                {String(key).replace(/_/g, " ")}
              </span>
              <span className="text-slate-200">{String(value)}</span>
            </span>
          ))}
          {hiddenSpecCount > 0 && (
            <span className="chip text-slate-500">
              +{hiddenSpecCount} atribut
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => onResultClick && onResultClick(item.id)}
          className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-sky-300/30 hover:bg-sky-400/10 hover:text-sky-200"
        >
          Lihat Spesifikasi
        </button>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 break-words text-xs font-semibold text-sky-300 transition-colors hover:text-sky-200 hover:underline sm:text-sm"
        >
          Buka ulasan lengkap{" "}
          <ExternalLink size={13} strokeWidth={1.8} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
