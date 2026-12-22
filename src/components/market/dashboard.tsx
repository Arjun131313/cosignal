import type { DemoLoan } from "@/lib/marketplace";
import { developmentBySlug } from "@/lib/marketplace";
import { formatDate, formatPounds } from "@/lib/format";
import { cx } from "../ui";

export function Panel({ id, title, sub, action, children, className }: { id: string; title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className={cx("min-w-0 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`h-${id}`} className="text-[1.05rem] font-semibold text-ink-900">
            {title}
          </h2>
          {sub && <p className="mt-0.5 max-w-[68ch] text-sm text-ink-600">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One strip of headline figures, divided by hairlines. */
export function KpiStrip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section id="overview" aria-label={label} className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line xl:grid-cols-4">
      {children}
    </section>
  );
}

export function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "warn" }) {
  return (
    <div className="bg-white p-4 sm:p-5">
      <p className="text-[0.8125rem] text-ink-600">{label}</p>
      <p className={cx("num mt-1.5 font-display text-[1.55rem] leading-tight sm:text-[1.9rem]", tone === "good" ? "text-signal-700" : tone === "warn" ? "text-amber-700" : "text-ink-900")}>{value}</p>
      {note && <p className="mt-1 text-xs text-ink-600">{note}</p>}
    </div>
  );
}

/** One milestone as two half-bars, one for each side. Green only when both have confirmed. */
export function KeysMini({ op, inv }: { op: boolean; inv: boolean }) {
  const both = op && inv;
  const dot = (on: boolean) => cx("h-2 w-3", on ? (both ? "bg-signal-600" : "bg-amber-600") : "bg-ink-200");
  return (
    <span className="inline-flex items-center gap-px overflow-hidden rounded-full" title={both ? "Confirmed by both sides" : op || inv ? "Confirmed by one side" : "Not confirmed yet"}>
      <span className={dot(op)} aria-hidden="true" />
      <span className={dot(inv)} aria-hidden="true" />
      <span className="sr-only">{both ? "Confirmed by both sides" : op || inv ? "Confirmed by one side only" : "Not confirmed yet"}</span>
    </span>
  );
}

/** Each loan as a bar from the day funds were sent to the day capital is due. */
export function LoanTimeline({ loans, now }: { loans: DemoLoan[]; now: string }) {
  const t = (d: string) => new Date(`${d}T00:00:00Z`).getTime();
  const from = Math.min(...loans.map((l) => t(l.start)));
  const to = Math.max(...loans.map((l) => t(l.due)));
  const at = (ms: number) => ((ms - from) / (to - from)) * 100;
  const years: number[] = [];
  for (let y = new Date(from).getUTCFullYear() + 1; Date.UTC(y, 0, 1) < to; y++) years.push(y);
  const nowAt = at(t(now));
  return (
    <div className="text-sm">
      <div className="relative mb-2 ml-0 h-5 text-xs text-ink-600 sm:ml-52" aria-hidden="true">
        {years.map((y) => (
          <span key={y} className="num absolute top-0 border-l border-line pl-1.5" style={{ left: `${at(Date.UTC(y, 0, 1))}%` }}>
            {y}
          </span>
        ))}
      </div>
      <ul className="space-y-4 sm:space-y-0">
        {[...loans]
          .sort((a, b) => a.start.localeCompare(b.start))
          .map((l) => {
            const repaid = l.status === "Repaid";
            const start = at(t(l.start));
            const end = at(t(l.due));
            const done = repaid ? 100 : ((nowAt - start) / (end - start)) * 100;
            return (
              <li key={l.id} className="items-center sm:flex sm:h-14 sm:border-t sm:border-line/70">
                <span className="block shrink-0 pr-4 sm:w-52">
                  <span className="block truncate font-medium text-ink-900">{developmentBySlug(l.developmentSlug)!.title}</span>
                  <span className="num text-xs text-ink-600">
                    {formatPounds(l.capital)}, {repaid ? "repaid" : "due"} {formatDate(l.due)}
                  </span>
                </span>
                <span className="relative mt-1.5 block h-2.5 flex-1 rounded-full bg-paper-2 sm:mt-0" aria-hidden="true">
                  <span className={cx("absolute inset-y-0 overflow-hidden rounded-full", repaid ? "bg-signal-600" : "bg-ink-300")} style={{ left: `${start}%`, width: `${end - start}%` }}>
                    {!repaid && <span className="absolute inset-y-0 left-0 bg-ink-900" style={{ width: `${done}%` }} />}
                  </span>
                  <span className="absolute -inset-y-1.5 w-px bg-brick-600" style={{ left: `${nowAt}%` }} />
                </span>
              </li>
            );
          })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-signal-600" aria-hidden="true" /> Repaid, confirmed by both
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-ink-900" aria-hidden="true" /> Running, time passed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-px bg-brick-600" aria-hidden="true" /> {formatDate(now)}
        </span>
      </p>
    </div>
  );
}
