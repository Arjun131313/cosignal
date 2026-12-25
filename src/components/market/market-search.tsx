import { Search } from "lucide-react";
import { STRATEGIES } from "@/lib/marketplace";
import { buttonClass, cx } from "../ui";

const LABEL = "block text-sm font-semibold text-ink-900";
const BOX = "mt-0.5 w-full min-w-0 border-0 bg-transparent p-0 text-base text-ink-800 outline-none focus-visible:outline-none placeholder:text-ink-500";
const CELL = "min-w-0 rounded-xl px-4 py-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-600 hover:bg-paper";

/** The homepage search. A plain form that opens the marketplace, so it works before the page has finished loading. */
export function MarketSearch({ className }: { className?: string }) {
  return (
    <form action="/marketplace" role="search" aria-label="Search the marketplace" className={cx("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-lift)] md:grid-cols-[1.6fr_1fr_1fr_auto]", className)}>
      <label className={CELL}>
        <span className={LABEL}>Where or who</span>
        <input type="search" name="q" maxLength={80} placeholder="Town, postcode or company" className={BOX} />
      </label>
      <label className={cx(CELL, "max-md:hidden")}>
        <span className={LABEL}>Looking for</span>
        <select name="tab" defaultValue="operators" className={BOX}>
          <option value="operators">Operators</option>
          <option value="developments">Developments</option>
        </select>
      </label>
      <label className={cx(CELL, "max-md:hidden")}>
        <span className={LABEL}>Kind of project</span>
        <select name="strategies" defaultValue="" className={BOX}>
          <option value="">Any kind</option>
          {STRATEGIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <button type="submit" className={buttonClass("primary", "lg", "max-sm:w-12 max-sm:px-0 md:h-14 md:rounded-xl")}>
        <Search size={18} aria-hidden="true" /> <span className="max-sm:sr-only">Search</span>
      </button>
    </form>
  );
}
