import { describe, expect, it } from "vitest";
import { budgetLine, budgetNow, poundsOrNull } from "./budget";

const row = (created_at: string, budget_pounds: number | null, spent_pounds: number | null) => ({ created_at, budget_pounds, spent_pounds });

describe("budget against spending", () => {
  it("compares the latest figures with the first budget, in any order, skipping updates without figures", () => {
    expect(budgetNow([row("2026-05-01", 110000, 120000), row("2026-06-01", null, null), row("2026-03-01", 90000, 10000)])).toMatchObject({ budget: 110000, firstBudget: 90000, spent: 120000, raisedBy: 20000, over: 10000, usedPercent: 109, asOf: "2026-05-01" });
    expect(budgetNow([row("2026-06-01", null, null)])).toBeNull();
  });
  it("remembers an overspend after a lower figure", () => {
    expect(budgetNow([row("2026-03-01", 100000, 130000), row("2026-04-01", 100000, 90000)])).toMatchObject({ over: 0, mostOver: 30000 });
  });
  it("says when spending is over", () => {
    expect(budgetLine(90000, 61000)).toBe("£61,000 spent of a £90,000 budget");
    expect(budgetLine(90000, 95000)).toBe("£95,000 spent of a £90,000 budget, £5,000 over");
  });
  it("reads pounds however they are typed", () => {
    expect([poundsOrNull("£90,000.00"), poundsOrNull(" "), poundsOrNull("0")]).toEqual([90000, null, 0]);
    expect(poundsOrNull("lots")).toBeNaN();
  });
});
