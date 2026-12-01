import { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  BatteryCharging,
  Camera,
  ChevronDown,
  Cpu,
  FileText,
  HardDrive,
  LayoutGrid,
  MemoryStick,
  Monitor,
  X,
} from "lucide-react";
import { getSourceBadgeClass } from "../utils/sourceBadge.js";

function formatSpecLabel(key) {
  return String(key)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function specIcon(key) {
  const normalized = String(key).toLowerCase();
  if (normalized.includes("chip") || normalized.includes("processor") || normalized.includes("cpu")) {
    return Cpu;
  }
  if (normalized.includes("ram") || normalized.includes("memory")) {
    return MemoryStick;
  }
  if (
    normalized.includes("storage") ||
    normalized.includes("rom") ||
    normalized.includes("penyimpanan")
  ) {
    return HardDrive;
  }
  if (
    normalized.includes("screen") ||
    normalized.includes("display") ||
    normalized.includes("layar")
  ) {
    return Monitor;
  }
  if (normalized.includes("battery") || normalized.includes("baterai")) {
    return BatteryCharging;
  }
  if (normalized.includes("camera") || normalized.includes("kamera")) {
    return Camera;
  }
  return LayoutGrid;
}

export default function SpecsModal({ document: doc, onClose }) {
  useEffect(() => {
    if (!doc) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const specs = doc.specs || {};
  const specEntries = Object.entries(specs);
  const reviewText = doc.content || "";
  const reviewWordCount = reviewText.trim()
    ? reviewText.trim().split(/\s+/).length
    : 0;

  // Portal to document.body: page panes carry a lingering transform from the
  // fade-up animation, and a transformed ancestor turns `fixed` positioning
  // into pane-relative positioning, which pushed the centered card far below
  // the viewport. Rendering at the body level keeps the dialog viewport-fixed.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Spesifikasi teknis"
    >
      <div
        className="fixed inset-0 bg-ink-950/80 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="panel relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-300/60 to-transparent"
        />

        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] bg-white/[0.02] px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="icon-tile h-10 w-10 shrink-0 text-sky-300">
              <LayoutGrid size={18} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                Detail dokumen
              </p>
              <h2 className="mt-1 min-w-0 break-words pr-2 font-display text-base font-bold text-white sm:text-lg">
                {doc.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            aria-label="Tutup modal"
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={getSourceBadgeClass(doc.source)}>
              [{doc.source || "Sumber"}]
            </span>
            <span className="badge border border-white/10 bg-white/[0.04] text-slate-300">
              {doc.category || "Gadget"}
            </span>
            <span className="text-xs text-slate-500">{doc.date || "-"}</span>
          </div>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                <LayoutGrid
                  size={16}
                  strokeWidth={1.6}
                  className="text-sky-300"
                  aria-hidden="true"
                />
                Spesifikasi Teknis
              </h3>
              <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-slate-500">
                {specEntries.length} atribut
              </span>
            </div>

            {specEntries.length > 0 ? (
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {specEntries.map(([key, value]) => {
                  const Icon = specIcon(key);
                  return (
                    <div
                      key={key}
                      className="group rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 transition-colors hover:border-sky-300/20 hover:bg-white/[0.045]"
                    >
                      <dt className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                        <Icon
                          size={12}
                          strokeWidth={1.7}
                          className="text-sky-300/70"
                          aria-hidden="true"
                        />
                        {formatSpecLabel(key)}
                      </dt>
                      <dd className="mt-1 break-words text-sm font-medium leading-snug text-slate-100">
                        {String(value)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-slate-500">
                Spesifikasi teknis belum terekstrak untuk dokumen ini.
              </p>
            )}
          </section>

          <section>
            <details className="group overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 transition-colors hover:bg-white/[0.04] [&::-webkit-details-marker]:hidden sm:px-4">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <FileText
                    size={16}
                    strokeWidth={1.6}
                    className="text-violet-300"
                    aria-hidden="true"
                  />
                  Ulasan Lengkap
                </span>
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  {reviewWordCount > 0
                    ? `${reviewWordCount} kata`
                    : "Tidak tersedia"}
                  <ChevronDown
                    size={16}
                    strokeWidth={1.75}
                    className="transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <div className="border-t border-white/[0.06] px-3 py-3 sm:px-4">
                <p className="whitespace-pre-line break-words text-sm leading-relaxed text-slate-400">
                  {reviewText || "Konten ulasan tidak tersedia."}
                </p>
              </div>
            </details>

            <p className="mt-3 break-all text-xs text-slate-500">
              Sumber:{" "}
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 hover:text-sky-200 hover:underline"
              >
                {doc.url}
              </a>
            </p>
          </section>
        </div>

        <div className="border-t border-white/[0.08] bg-white/[0.02] px-4 py-3 sm:px-6 sm:py-4">
          <button onClick={onClose} className="btn-primary w-full">
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
