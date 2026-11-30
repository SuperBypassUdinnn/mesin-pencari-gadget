import { useState } from "react";
import {
  ArrowUpRight,
  BatteryCharging,
  Laptop,
  Loader2,
  Search,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";

const QUICK_SUGGESTIONS = [
  {
    text: "ASUS Zenbook Intel OLED",
    icon: Laptop,
    tone: "text-sky-300",
  },
  {
    text: "smartphone MediaTek Dimensity 5G",
    icon: Smartphone,
    tone: "text-violet-300",
  },
  {
    text: "HP baterai tahan lama seharian tanpa sering cas",
    icon: BatteryCharging,
    tone: "text-emerald-300",
  },
];

export default function SearchBar({ value, onChange, onSearch, loading }) {
  const [inputValue, setInputValue] = useState(value || "");

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearch(inputValue.trim());
  };

  const handleClear = () => {
    setInputValue("");
    onChange("");
    onSearch("");
  };

  const handleSuggestion = (suggestion) => {
    setInputValue(suggestion);
    onChange(suggestion);
    onSearch(suggestion);
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <form onSubmit={handleSubmit} className="group relative">
        <div className="rounded-2xl bg-gradient-to-r from-sky-400/40 via-blue-500/25 to-violet-500/40 p-[1px] shadow-glow transition duration-300 group-focus-within:from-sky-300/70 group-focus-within:via-blue-400/50 group-focus-within:to-violet-400/70">
          <div className="rounded-[15px] bg-ink-900/95 p-2 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-sky-300">
                  <Search size={19} strokeWidth={1.8} aria-hidden="true" />
                </div>
                <input
                  type="search"
                  value={inputValue}
                  onChange={(event) => {
                    setInputValue(event.target.value);
                    onChange(event.target.value);
                  }}
                  onBlur={(event) => setInputValue(event.target.value)}
                  placeholder="Cari review atau spesifikasi gadget"
                  className="input-field h-12 border-0 bg-transparent pl-12 pr-20 text-sm shadow-none focus:bg-transparent focus:ring-0 sm:text-base"
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Kata kunci pencarian gadget"
                />
                <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
                  {inputValue.length > 0 && !loading && (
                    <button
                      type="button"
                      onClick={handleClear}
                      aria-label="Hapus pencarian"
                      className="rounded-md p-1 text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                    >
                      <X size={17} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  )}
                  <span className="kbd hidden sm:inline-flex">Enter</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || inputValue.trim().length === 0}
                className="btn-primary h-12 shrink-0 px-4 text-sm sm:px-6"
              >
                {loading ? (
                  <>
                    <Loader2
                      size={16}
                      strokeWidth={2}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    <span className="ml-2 hidden text-xs font-semibold sm:inline">
                      Memuat
                    </span>
                  </>
                ) : (
                  <>
                    <Search
                      size={16}
                      strokeWidth={2}
                      className="sm:hidden"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">Cari</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {!loading && inputValue.trim().length === 0 && (
          <div className="mt-5">
            <p className="mb-2.5 flex items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              <Sparkles size={13} strokeWidth={1.8} aria-hidden="true" />
              Coba pencarian populer
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {QUICK_SUGGESTIONS.map((suggestion) => {
                const Icon = suggestion.icon;
                return (
                  <button
                    key={suggestion.text}
                    type="button"
                    onClick={() => handleSuggestion(suggestion.text)}
                    className="group/pill inline-flex w-full items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-left text-xs font-medium leading-snug text-slate-300 transition duration-200 hover:-translate-y-0.5 hover:border-sky-300/25 hover:bg-white/[0.06] hover:text-white focus:outline-none focus:ring-2 focus:ring-sky-300/50 focus:ring-offset-2 focus:ring-offset-ink-950 active:scale-[0.99] sm:w-auto sm:text-sm"
                  >
                    <Icon
                      size={15}
                      strokeWidth={1.8}
                      className={`shrink-0 ${suggestion.tone}`}
                      aria-hidden="true"
                    />
                    {suggestion.text}
                    <ArrowUpRight
                      size={14}
                      strokeWidth={1.8}
                      className="ml-auto shrink-0 text-slate-600 transition-colors group-hover/pill:text-sky-300"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
