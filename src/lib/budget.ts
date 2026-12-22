import { formatPounds } from "./format";

export type BudgetFigures = { budget_pounds: number | null; spent_pounds: number | null; created_at: string };

/** What the operator last said about money on a property, against what they first said. Self-reported throughout. */
export function budgetNow(rows: readonly BudgetFigures[]) {
  const said = rows
    .filter((r): r is BudgetFigures & { budget_pounds: number; spent_pounds: number } => r.budget_pounds !== null && r.spent_pounds !== null)
    .toSorted((a, b) => a.created_at.localeCompare(b.created_at));
  const first = said[0];
  const last = said.at(-1);
  if (!first || !last) return null;
  return {
    budget: last.budget_pounds,
    spent: last.spent_pounds,
    firstBudget: first.budget_pounds,
    asOf: last.created_at,
    usedPercent: Math.round((last.spent_pounds / last.budget_pounds) * 100),
    over: Math.max(0, last.spent_pounds - last.budget_pounds),
    /** The most it was ever reported over budget, so a later lower figure does not hide it. */
    mostOver: Math.max(0, ...said.map((r) => r.spent_pounds - r.budget_pounds)),
    raisedBy: last.budget_pounds - first.budget_pounds,
  };
}

/** One update's figures in a sentence. */
export function budgetLine(budget: number, spent: number): string {
  const over = spent - budget;
  return `${formatPounds(spent)} spent of a ${formatPounds(budget)} budget${over > 0 ? `, ${formatPounds(over)} over` : ""}`;
}

/** Whole pounds from a box; null when empty; NaN for anything else. */
export function poundsOrNull(raw: string): number | null {
  const v = raw.replace(/[£,\s]/g, "").replace(/\.0+$/, "");
  return v === "" ? null : /^\d{1,9}$/.test(v) ? Number(v) : Number.NaN;
}
