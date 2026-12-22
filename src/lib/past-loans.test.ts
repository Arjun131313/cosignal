import { describe, expect, it } from "vitest";
import { pastLoanTotals, readPastLoans } from "./past-loans";

function form(fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const good = { "1.title": "First terrace", "1.amount": "£21,000", "1.start_on": "2024-01-10", "1.due_on": "2025-01-10", "1.outcome": "repaid", "1.repaid_on": "2025-01-05" };

describe("bringing in past loans", () => {
  it("reads several loans, whatever rows were removed in between", () => {
    const r = readPastLoans(form({ rows: "1,4", label: "Lender A", ...good, "4.title": "Second", "4.amount": "40000", "4.start_on": "2024-02-10", "4.due_on": "2025-02-10", "4.outcome": "not_repaid", "4.repaid_on": "2025-01-01" }));
    expect(r.ok && r.loans.map((l) => [l.amount, l.repaid_on])).toEqual([[21000, "2025-01-05"], [40000, null]]);
  });
  it("points at the exact field that is wrong", () => {
    const r = readPastLoans(form({ rows: "1,2", label: "", ...good, "1.repaid_on": "2023-01-01", "2.title": "x" }));
    const e = r.ok ? {} : r.state.fieldErrors!;
    expect(e["1.repaid_on"]).toEqual(["This is before the loan started."]);
    expect(e["2.title"]).toBeTruthy();
    expect(e["2.amount"]).toBeTruthy();
    expect(e.label).toBeTruthy();
  });
  it("sends a loan that is still running to loan records", () => {
    const r = readPastLoans(form({ rows: "1", label: "A", ...good, "1.due_on": "2099-01-01", "1.outcome": "not_repaid" }));
    expect(!r.ok && r.state.fieldErrors!["1.due_on"]![0]).toMatch(/still running/);
  });
  it("counts only what both sides agree on", () => {
    expect(pastLoanTotals([{ state: "both", result: "repaid_late" }, { state: "self_reported", result: "repaid_by_due" }, { state: "differ", result: "repaid_by_due" }])).toMatchObject({ all: 3, both: 1, bothByDue: 0, bothLate: 1, waiting: 1, differ: 1 });
  });
});
