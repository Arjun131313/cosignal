import { describe, expect, it } from "vitest";
import type { RepaymentRow } from "./database.types";
import { NOT_SAID, dueTogether, portfolio } from "./portfolio";

const row = (deal_id: string, amount_pounds: number, due_on: string, outcome: RepaymentRow["outcome"] = "outstanding") => ({ deal_id, amount_pounds, due_on, outcome, my_side: "investor", deal_status: "active", transfer_confirmed: deal_id !== "z" }) as RepaymentRow;
const paid = (deal_id: string, capital_pence: number) => ({ id: deal_id, deal_id, lender_id: "me", received_on: "2026-12-01", capital_pence, interest_pence: 500, created_at: "" });
const about = (id: string) => ({ title: id, operator: id === "c" ? null : "Olga" });

describe("portfolio", () => {
  const rows = [row("a", 50_000, "2027-02-01"), row("b", 30_000, "2026-12-01", "overdue"), row("c", 20_000, "2028-06-01"), row("d", 40_000, "2026-06-01", "repaid_on_time")];
  const p = portfolio(rows, [paid("a", 1_000_000)], [{ deal_id: "a", project: "Mill Lane", region: "East Midlands", strategy: "HMO", mine: true }], [], about, "2026-12-25");
  const view = (key: string) => p.views.find((v) => v.key === key)!;

  it("takes capital already received off what is outstanding", () => {
    expect(p.outstanding).toBe(90_000);
    expect(p.returned).toBe(50_000);
  });
  it("splits what is left, with unlabelled loans last", () => {
    expect(view("operator").slices.map((s) => [s.name, s.pounds])).toEqual([["Olga", 70_000], [NOT_SAID, 20_000]]);
    expect(view("area").slices[0]).toMatchObject({ name: "East Midlands", pounds: 40_000, loans: 1 });
    expect(view("area").unlabelled).toBe(true);
    for (const v of p.views) expect(v.slices.reduce((t, s) => t + s.share, 0)).toBeCloseTo(1);
  });
  it("keeps due dates in time order, past due first", () => {
    expect(view("due").slices.map((s) => s.name)).toEqual(["Past the due date", "Within 3 months", "More than a year away"]);
  });
  it("counts how finished loans ended, and never hides an overdue one", () => expect(p.history).toEqual({ onTime: 1, late: 0, repaid: 0, unsupported: 0, overdue: 1 }));
  it("keeps a repayment without a confirmed transfer apart", () => {
    const odd = portfolio([row("z", 5_000, "2026-06-01", "repaid")], [], [], [], about, "2026-12-25");
    expect(odd.returned).toBe(0);
    expect(odd.history).toMatchObject({ repaid: 0, unsupported: 1 });
  });
  it("never takes off more capital than was lent", () => expect(portfolio([row("a", 100, "2027-02-01")], [paid("a", 9_999_999)], [], [], about, "2026-12-25").outstanding).toBe(0));
});

describe("dueTogether", () => {
  const l = (id: string, pounds: number, due: string) => ({ id, pounds, due });
  it("finds the largest group within 30 days", () => expect(dueTogether([l("a", 1, "2027-01-01"), l("b", 2, "2027-01-20"), l("c", 9, "2027-02-10"), l("d", 50, "2027-09-01")])).toMatchObject({ ids: ["b", "c"], pounds: 11 }));
  it("says nothing about loans far apart", () => expect(dueTogether([l("a", 1, "2027-01-01"), l("b", 2, "2027-06-01")])).toBeNull());
});
