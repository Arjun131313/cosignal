import { formatDate, formatPounds } from "@/lib/format";
import type { BudgetFigures } from "@/lib/budget";
import { budgetNow } from "@/lib/budget";
import { cx } from "./ui";

/** Budget against spending, as the operator last reported it. */
export function BudgetSummary({ rows, oneLoan }: { rows: readonly BudgetFigures[]; oneLoan?: boolean }) {
  const b = budgetNow(rows);
  if (!b) return null;
  return (
    <div className="rounded-lg border border-line bg-paper p-4 text-sm" data-testid="budget">
      <p className="font-semibold text-ink-900">
        <span className="num">{formatPounds(b.spent)}</span> spent of <span className="num">{formatPounds(b.budget)}</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100" role="presentation">
        <div className={cx("h-full rounded-full", b.over ? "bg-amber-600" : "bg-ink-900")} style={{ width: `${Math.min(100, b.usedPercent)}%` }} />
      </div>
      <p className="mt-2 text-ink-700">
        {b.over ? <span className="font-semibold text-amber-700">{formatPounds(b.over)} over budget. </span> : null}
        {b.raisedBy !== 0 ? `The first budget ${oneLoan ? "sent to this loan" : "you gave"} was ${formatPounds(b.firstBudget)}. ` : ""}
        {b.mostOver > b.over ? `It was earlier reported as ${formatPounds(b.mostOver)} over budget. ` : ""}
        Self-reported by the operator on {formatDate(b.asOf)}, not checked by us.
      </p>
    </div>
  );
}
