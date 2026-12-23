import type { DealParty, LoanExtensionRow, RepaymentRow } from "@/lib/database.types";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import type { LoanNow } from "@/lib/loan-summary";
import { daysUntil } from "@/lib/repayments";
import { dueDates } from "@/lib/repayment-plan";
import { cx } from "@/components/ui";

function Cell({ label, value, note, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "warn" | "bad" }) {
  return (
    <div className="min-w-0 bg-white p-4 sm:p-5">
      <dt className="text-[0.8125rem] text-ink-600">{label}</dt>
      <dd className={cx("num mt-1 break-words text-lg font-semibold leading-snug tracking-[-0.01em]", tone === "bad" ? "text-rust-700" : tone === "warn" ? "text-amber-700" : "text-ink-900")}>{value}</dd>
      {note && <dd className="mt-1 text-xs text-ink-600">{note}</dd>}
    </div>
  );
}

/** The loan in four facts, so nobody has to read the whole record to see where it stands. */
export function LoanSummary({ me, amounts, loan, extensions, now, progress, today, failed }: { me: DealParty; amounts: Partial<Record<DealParty, number>>; loan: RepaymentRow | null; extensions: readonly LoanExtensionRow[]; now: LoanNow; progress: { complete: number; total: number; disputed: number; delayed: number }; today: string; failed: boolean }) {
  const them: DealParty = me === "operator" ? "investor" : "operator";
  // Your own record gives the date while the two differ, so an overdue loan never loses its date here.
  const due = dueDates(loan?.due_on ?? null, extensions);
  const open = loan ? loan.outcome === "outstanding" || loan.outcome === "overdue" : false;
  const days = due.original ? daysUntil(due.original, today) : null;
  const count = days === null || !open ? null : days < 0 ? `${-days} ${days === -1 ? "day" : "days"} overdue` : days === 0 ? "Today" : `In ${days} ${days === 1 ? "day" : "days"}`;
  const differ = amounts[me] !== undefined && amounts[them] !== undefined && amounts[me] !== amounts[them];
  const trouble = [progress.disputed && `${progress.disputed} disputed`, progress.delayed && `${progress.delayed} delayed`].filter(Boolean).join(", ");
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line xl:grid-cols-4" data-testid="loan-summary">
      <Cell
        label="Amount"
        value={amounts[me] !== undefined ? formatPounds(amounts[me]) : "Not recorded"}
        tone={differ ? "bad" : undefined}
        note={differ ? `Their record says ${formatPounds(amounts[them]!)}` : amounts[them] === undefined ? "On your record only" : "The same on both records"}
      />
      <Cell
        label={due.extended ? "Original due date" : "Due date"}
        value={failed ? "Could not be loaded" : due.original ? formatDate(due.original) : "Not recorded"}
        tone={count ? (days! < 0 ? "bad" : undefined) : loan?.outcome === "repaid_late" ? "warn" : undefined}
        note={failed ? "Please try again" : [open ? count : loan && OUTCOME_LABELS[loan.outcome], loan?.terms_match === false && "Your two records differ", due.extended && `Later date accepted: ${formatDate(due.now)}`].filter(Boolean).join(". ")}
      />
      <Cell
        label="Steps confirmed by both"
        value={`${progress.complete} of ${progress.total}`}
        note={trouble || (loan?.delay_reported ? "A delay was reported: see the history" : "No open disputes or delays")}
        tone={progress.disputed ? "bad" : progress.delayed ? "warn" : undefined}
      />
      <Cell
        label={now.label}
        tone={now.kind === "key" ? "warn" : undefined}
        value={
          now.pos ? (
            <a href={`#step-${now.pos}`} className="underline-offset-4 hover:underline">
              {now.pos}. {now.title}
            </a>
          ) : (
            now.title
          )
        }
        note={now.note}
      />
    </dl>
  );
}

const PARTS = [
  ["milestones", "Milestones"],
  ["repayment", "Repayment"],
  ["terms", "Terms"],
  ["security", "Security"],
  ["updates", "Updates"],
  ["reviews", "Reviews"],
  ["history", "History"],
] as const;

/** Links to each part of the record. Stays at the top while the page scrolls. */
export function LoanParts() {
  return (
    <nav aria-label="Parts of this record" className="sticky top-14 z-20 -mx-5 border-b border-line bg-white/95 px-5 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0 lg:mx-0 lg:px-0 print:hidden">
      <ul className="no-scrollbar -mx-2 flex overflow-x-auto text-sm font-medium">
        {PARTS.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className="flex h-11 items-center whitespace-nowrap rounded-lg px-3 text-ink-700 hover:text-ink-950 hover:underline hover:underline-offset-4">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
