import { useState } from "react";
import { BarChart3, Cpu, Menu, Search, X } from "lucide-react";

const NAV_ITEMS = [
  { id: "pencarian", label: "Pencarian", icon: Search },
  { id: "evaluasi", label: "Evaluasi", icon: BarChart3 },
];

export default function Navbar({ view, onChangeView }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const goTo = (nextView) => {
    onChangeView(nextView);
    setMobileOpen(false);
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-white/[0.07] bg-ink-950/75 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[68px] items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goTo("pencarian")}
            className="group flex min-w-0 items-center gap-3 rounded-xl text-left"
            aria-label="Mesin Pencari Gadget, buka halaman pencarian"
          >
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow-sm">
              <span className="absolute inset-[1px] rounded-[11px] bg-ink-950/15" />
              <Cpu size={19} strokeWidth={1.8} className="relative" />
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline gap-1 text-base font-extrabold tracking-tight text-white sm:text-lg">
                <span className="truncate">MesinPencari</span>
                <span className="hidden text-slate-400 sm:inline">Gadget</span>
              </span>
              <span className="hidden text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500 sm:block">
                Vertical Search Engine
              </span>
            </span>
          </button>

          <div className="hidden items-center rounded-full border border-white/10 bg-white/[0.04] p-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                    active
                      ? "bg-brand-gradient text-white shadow-glow-sm"
                      : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                  }`}
                >
                  <Icon
                    size={15}
                    strokeWidth={active ? 2.1 : 1.7}
                    aria-hidden="true"
                  />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 xl:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-400" />
              IR 2025/2026
            </span>
            <button
              type="button"
              onClick={() => goTo("pencarian")}
              className={`btn-ghost hidden items-center gap-2 sm:flex ${
                view === "pencarian"
                  ? "border-sky-300/30 bg-sky-400/10 text-sky-200"
                  : ""
              }`}
              title="Buka tampilan komparasi Split View"
              aria-label="Buka tampilan Split View"
              aria-pressed={view === "pencarian"}
            >
              <BarChart3 size={16} strokeWidth={1.7} aria-hidden="true" />
              <span className="text-xs font-semibold">Split View</span>
            </button>
            <button
              type="button"
              className="btn-ghost px-3 md:hidden"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label="Buka menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X size={20} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Menu size={20} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/[0.07] py-3 md:hidden">
            <div className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition-colors ${
                      active
                        ? "bg-brand-soft text-white ring-1 ring-inset ring-sky-300/20"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                    {item.label}
                    {active && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sky-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
