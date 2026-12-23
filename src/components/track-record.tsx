import { CalendarClock, EyeOff } from "lucide-react";
import {
  BASIS_FILL,
  BASIS_LABELS,
  EXAMPLE_AS_OF,
  OUTCOME_LABELS,
  maturities,
  monthsBetween,
  repaidByYear,
  reportingGaps,
  trackRecord,
  type Basis,
  type ExampleLoan,
} from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { monthLabel } from "@/lib/track-record";
import type { Tone } from "@/lib/milestones";
import { BasisLegend, RepaidByYearChart } from "./charts";
import { TonePill } from "./deal-ui";
import { Card, SectionTitle, cx } from "./ui";

const CONFIRMED: Basis[] = ["both", "verified"];

/** Green only for outcomes both parties confirmed. Self-reported stays neutral. */
function outcomeTone(l: ExampleLoan): Tone {
  if (l.outcome === "defaulted" || l.outcome === "overdue") return "rust";
  if (l.outcome === "repaid_late") return "amber";
  if (l.outcome === "outstanding" || l.outcome === "repaid" || l.basis === "self_reported") return "neutral";
  return "signal";
}

export function BasisTag({ basis }: { basis: Basis }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-700" title={BASIS_LABELS[basis].help}>
      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: BASIS_FILL[basis] }} aria-hidden="true" />
      {BASIS_LABELS[basis].label}
    </span>
  );
}

/**
 * The headline figures, side by side: everything recorded, then only what
 * both parties confirmed. Readers can see at once how much rests on the
 * operator's word alone.
 */
export function RecordFigures({
  loans,
  repeatLenders,
}: {
  loans: readonly ExampleLoan[];
  /** Totals from the database for shared records, which carry no per-loan lender. */
  repeatLenders?: { all: number; confirmed: number };
}) {
  const all = trackRecord(loans);
  const conf = trackRecord(loans, CONFIRMED);
  if (repeatLenders) {
    all.repeatLenders = repeatLenders.all;
    conf.repeatLenders = repeatLenders.confirmed;
  }
  const rows: [string, string, string][] = [
    ["Loans recorded", String(all.loans), String(conf.loans)],
    ["Capital borrowed", formatPounds(all.borrowedPounds), formatPounds(conf.borrowedPounds)],
    ["Capital repaid", formatPounds(all.repaidPounds), formatPounds(conf.repaidPounds)],
    ["Capital not yet repaid", formatPounds(all.outstandingPounds), formatPounds(conf.outstandingPounds)],
    ["Repaid on time", `${all.onTime} of ${all.closed}`, `${conf.onTime} of ${conf.closed}`],
    ["Repaid late", String(all.late), String(conf.late)],
    ...(all.overdue ? ([["Past due, repayment not confirmed", String(all.overdue), String(conf.overdue)]] as [string, string, string][]) : []),
    ["Defaults", String(all.defaulted), String(conf.defaulted)],
    ["Investors who lent again", String(all.repeatLenders), String(conf.repeatLenders)],
    // Real records do not carry reviews here, and "none yet" would be untrue.
    ...(all.averageReview ? ([["Average investor review", `${all.averageReview} out of 5 (${all.reviews})`, conf.averageReview ? `${conf.averageReview} out of 5 (${conf.reviews})` : "None yet"]] as [string, string, string][]) : []),
  ];
  return (
    <div className="relative overflow-x-auto" role="region" aria-label="Track record figures" tabIndex={0}>
      <table className="w-full text-sm">
        <caption className="sr-only">Track record figures: everything recorded, and only loans both parties confirmed</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-500">
            <th scope="col" className="py-2 pr-4 font-medium">
              Figure
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Everything recorded
            </th>
            <th scope="col" className="py-2 text-right font-medium text-signal-700">
              Confirmed by both
            </th>
          </tr>
        </thead>
        <tbody className="num">
          {rows.map(([label, a, b]) => (
            <tr key={label} className="border-b border-line/70 last:border-b-0">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-700">
                {label}
              </th>
              <td className="py-2.5 pr-4 text-right text-ink-900">{a}</td>
              <td className="py-2.5 text-right font-semibold text-ink-900">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-ink-500">
        Past repayments do not mean future loans will be repaid. {all.averageReview ? "Reviews are investors’ own opinions, not a recommendation." : ""}
      </p>
    </div>
  );
}

/** The mix of sources, as one proportional bar with counts. */
export function BasisBar({ loans }: { loans: readonly ExampleLoan[] }) {
  const r = trackRecord(loans);
  const order = (["verified", "both", "self_reported"] as Basis[]).filter((b) => b !== "verified" || r.byBasis.verified > 0);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
        {order.map((b) => (
          <span key={b} className="block h-full" style={{ width: `${(r.byBasis[b] / r.loans) * 100}%`, backgroundColor: BASIS_FILL[b] }} />
        ))}
      </div>
      <ul className="mt-3 grid gap-1.5 text-sm">
        {order.map((b) => (
          <li key={b} className="flex items-center justify-between gap-3">
            <BasisTag basis={b} />
            <span className="num font-semibold text-ink-900">
              {r.byBasis[b]} {r.byBasis[b] === 1 ? "loan" : "loans"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RepaidChartCard({ loans }: { loans: readonly ExampleLoan[] }) {
  const data = repaidByYear(loans);
  const hideVerified = !loans.some((l) => l.basis === "verified");
  return (
    <Card>
      <SectionTitle aside={<BasisLegend hideVerified={hideVerified} />}>Capital repaid, by the year it was due</SectionTitle>
      {data.length ? <RepaidByYearChart data={data} /> : <p className="py-8 text-center text-sm text-ink-600">Nothing repaid yet. A loan appears here once its repayment is confirmed.</p>}
      {data.length > 0 && <div className="sr-only">
      <table>
        <caption>Capital repaid, by the year it was due and by source</caption>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Confirmed and document checked</th>
            <th scope="col">Confirmed by both</th>
            <th scope="col">Self-reported</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.year}>
              <th scope="row">{d.year}</th>
              <td>{formatPounds(d.verified)}</td>
              <td>{formatPounds(d.both)}</td>
              <td>{formatPounds(d.self_reported)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>}
    </Card>
  );
}

export function GapsNotice({ loans, projectsBeforeJoining = 0, gaps }: { loans: readonly ExampleLoan[]; projectsBeforeJoining?: number; gaps?: string[] }) {
  return (
    <section aria-labelledby="gaps-title" className="rounded-[var(--radius-card)] border border-amber-600/30 bg-amber-50 p-5 sm:p-6">
      <h2 id="gaps-title" className="flex items-center gap-2 text-lg font-semibold text-amber-700">
        <EyeOff size={18} aria-hidden="true" />
        What this record does not show
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-800">
        {(gaps ?? reportingGaps(loans, projectsBeforeJoining)).map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </section>
  );
}

export function MaturityCalendar({ loans, asOf = EXAMPLE_AS_OF, limit }: { loans: readonly ExampleLoan[]; asOf?: string; limit?: number }) {
  const all = maturities(loans);
  const due = limit ? all.slice(0, limit) : all;
  return (
    <Card>
      <SectionTitle aside={<span className="text-xs text-ink-500">As at {formatDate(asOf)}</span>}>Repayments coming due</SectionTitle>
      {due.length === 0 ? (
        <p className="text-sm text-ink-500">Nothing outstanding.</p>
      ) : (
        <ol className="divide-y divide-line">
          {due.map((l) => {
            const months = monthsBetween(asOf, l.due);
            return (
              <li key={l.ref} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-3">
                <span className="flex h-11 w-11 flex-col items-center justify-center rounded-md border border-line bg-paper text-center leading-none">
                  <span className="text-xs font-semibold text-ink-500">{new Date(`${l.due}T12:00:00Z`).toLocaleString("en-GB", { month: "short", timeZone: "UTC" })}</span>
                  <span className="num mt-0.5 text-xs font-semibold text-ink-900">{l.due.slice(0, 4)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink-900">{l.project}</span>
                  <span className="block text-xs text-ink-500">
                    Due {formatDate(l.due)}
                  </span>
                  <span className="mt-0.5 block">
                    <BasisTag basis={l.basis} />
                  </span>
                </span>
                <span className="text-right">
                  <span className="num block font-semibold">{formatPounds(l.amountPounds)}</span>
                  <span className={cx("inline-flex items-center gap-1 text-xs", months <= 3 ? "text-amber-700" : "text-ink-500")}>
                    <CalendarClock size={12} aria-hidden="true" />
                    {months <= 0 ? "Due this month" : `In ${months} ${months === 1 ? "month" : "months"}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {all.length > due.length && <p className="border-t border-line pt-3 text-xs text-ink-500">And {all.length - due.length} more after these.</p>}
    </Card>
  );
}

export function LoanHistoryTable({ loans, monthOnly = false }: { loans: readonly ExampleLoan[]; monthOnly?: boolean }) {
  const sorted = [...loans].sort((a, b) => b.started.localeCompare(a.started));
  return (
    <div className="relative overflow-x-auto" role="region" aria-label="Every recorded loan" tabIndex={0}>
      <table className="w-full stack text-sm">
        <caption className="sr-only">Every recorded loan, newest first</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-500">
            <th scope="col" className="py-2 pr-4 font-medium">Project</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Amount</th>
            <th scope="col" className="py-2 pr-4 font-medium">Due</th>
            <th scope="col" className="py-2 pr-4 font-medium">Outcome</th>
            <th scope="col" className="py-2 font-medium">How we know</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((l) => (
            <tr key={l.ref} className="border-b border-line/70 last:border-b-0">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal text-ink-900">{l.project}</th>
              <td data-label="Amount" className="num py-2.5 pr-4 text-right">{formatPounds(l.amountPounds)}</td>
              <td data-label="Due" className="py-2.5 pr-4 whitespace-nowrap text-ink-700">{monthOnly ? monthLabel(l.due) : formatDate(l.due)}</td>
              <td data-label="Outcome" className="py-2.5 pr-4">
                <TonePill tone={outcomeTone(l)}>
                  {OUTCOME_LABELS[l.outcome]}
                  {l.monthsLate ? `, ${l.monthsLate} months` : ""}
                </TonePill>
              </td>
              <td data-label="How we know" className="py-2.5">
                <BasisTag basis={l.basis} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
