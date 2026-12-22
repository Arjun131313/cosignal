import { describe, expect, it } from "vitest";
import type { MyDealRow, RepaymentRow } from "./database.types";
import { byOperator, formatPence, penceFrom, taxYear, yearCsv, yearSummary } from "./lending";

const loan = (deal_id: string, o: Partial<RepaymentRow> = {}) => ({ deal_id, title: deal_id, my_side: "investor", deal_status: "active", amount_pounds: 10000, due_on: "2027-03-03", outcome: "outstanding", ...o }) as RepaymentRow;
const deal = (id: string, counterparty_id: string | null, counterparty_name: string | null) => ({ id, counterparty_id, counterparty_name }) as MyDealRow;
const paid = (deal_id: string, received_on: string, capital_pence: number, interest_pence: number) => ({ id: received_on, deal_id, lender_id: "me", received_on, capital_pence, interest_pence, created_at: received_on });

describe("my lending", () => {
  it("groups by account once joined, by the typed name before, and never merges unnamed loans or loans I borrowed", () => {
    const rows = [loan("a"), loan("b", { outcome: "overdue", due_on: "2026-11-01" }), loan("c", { deal_status: "invited" }), loan("d", { deal_status: "invited" }), loan("e", { deal_status: "invited" }), loan("f", { deal_status: "invited" }), loan("g", { my_side: "operator" })];
    const groups = byOperator(rows, [deal("a", "op1", "Pia"), deal("b", "op1", "Pia"), deal("c", null, null)], new Map([["c", "Mill Homes"], ["d", "mill  homes"]]));
    expect(groups).toHaveLength(4);
    expect(groups[0]).toMatchObject({ name: "Pia", loans: 2, openPounds: 20000, overdue: 1, nextDue: "2026-11-01" });
    expect(groups.find((g) => g.name === "Mill Homes")).toMatchObject({ loans: 2, joined: false });
  });
  it("shows a closed account as a former member", () => {
    expect(byOperator([loan("a")], [deal("a", "op1", null)], new Map())[0].name).toBe("Former member");
  });
  it("uses the UK tax year", () => {
    expect([taxYear("2027-04-05"), taxYear("2027-04-06"), taxYear("2026-12-22")]).toEqual([2026, 2027, 2026]);
  });
  it("reads and writes pounds and pence", () => {
    expect([penceFrom("£1,250.50"), penceFrom(""), penceFrom("0.29")]).toEqual([125050, 0, 29]);
    expect([penceFrom("1.234"), penceFrom("-5"), penceFrom("ten")]).toEqual([Number.NaN, Number.NaN, Number.NaN]);
    expect([formatPence(80050), formatPence(2000000)]).toEqual(["£800.50", "£20,000"]);
  });
  it("adds up one tax year and makes a file a spreadsheet cannot run", () => {
    const s = yearSummary([paid("a", "2026-05-01", 0, 5025), paid("a", "2026-12-01", 100000, 0), paid("a", "2026-04-05", 999, 0)], 2026, () => ({ title: "=SUM(A1), the loan", operator: null }));
    expect(s).toMatchObject({ capital: 100000, interest: 5025 });
    expect(yearCsv(s).split("\r\n")[1]).toBe(`1 May 2026,"'=SUM(A1), the loan",,0.00,50.25,"Investor's own note, not checked"`);
  });
});
