import type { DealParty, LoanExtensionRow, RepaymentRow } from "@/lib/database.types";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { daysUntil } from "@/lib/repayments";
import { dueDates } from "@/lib/repayment-plan";
import { cx } from "@/components/ui";

function Cell({ label, value, note, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "warn" | "bad" }) {
  return (
    <div className="min-w-0 bg-white px-4 py-3 max-sm:grid max-sm:grid-cols-[8.5rem_1fr] max-sm:gap-x-3 sm:p-5">
      <dt className="text-[0.8125rem] text-ink-600 max-sm:pt-0.5">{label}</dt>
      <dd className={cx("num break-words text-base sm:mt-1 sm:text-lg font-semibold leading-snug tracking-[-0.01em]", tone === "bad" ? "text-rust-700" : tone === "warn" ? "text-amber-700" : "text-ink-900")}>{value}</dd>
      {note && <dd className="col-start-2 text-xs text-ink-600 sm:mt-1">{note}</dd>}
    </div>
  );
}

/** The loan in three facts, so nobody has to read the whole record to see where it stands. */
export function LoanSummary({ me, amounts, loan, extensions, progress, everDisputed, today, failed }: { me: DealParty; amounts: Partial<Record<DealParty, number>>; loan: RepaymentRow | null; extensions: readonly LoanExtensionRow[]; progress: { complete: number; total: number; disputed: number; delayed: number }; everDisputed: boolean; today: string; failed: boolean }) {
  const them: DealParty = me === "operator" ? "investor" : "operator";
  // Your own record gives the date while the two differ, so an overdue loan never loses its date here.
  const due = dueDates(loan?.due_on ?? null, extensions);
  const open = loan ? loan.outcome === "outstanding" || loan.outcome === "overdue" : false;
  const days = due.original ? daysUntil(due.original, today) : null;
  const count = days === null || !open ? null : days < 0 ? `${-days} ${days === -1 ? "day" : "days"} overdue` : days === 0 ? "Today" : `In ${days} ${days === 1 ? "day" : "days"}`;
  const differ = amounts[me] !== undefined && amounts[them] !== undefined && amounts[me] !== amounts[them];
  const trouble = [progress.disputed && `${progress.disputed} disputed`, progress.delayed && `${progress.delayed} delayed`].filter(Boolean).join(", ");
  const past = everDisputed && loan?.delay_reported ? "A dispute and a delay were recorded" : everDisputed ? "A dispute was recorded" : loan?.delay_reported ? "A delay was reported" : null;
  return (
    <dl className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-3" data-testid="loan-summary">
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
        label="Confirmed by both"
        value={`${progress.complete} of ${progress.total} steps`}
        note={trouble || (past ? <a href="#history" className="underline underline-offset-2">{past}: see History</a> : "No disputes or delays")}
        tone={progress.disputed ? "bad" : progress.delayed ? "warn" : undefined}
      />
    </dl>
  );
}
