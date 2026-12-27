import { describe, expect, it } from "vitest";
import type { MonthlyReportRow, RepaymentRow } from "./database.types";
import { daysUntil, maturityMonths, parseMonth, repaymentCalendar, reportSections, shiftMonth, summarise } from "./repayments";

const row = (o: Partial<RepaymentRow>): RepaymentRow => ({
  deal_id: "d", title: "Loan", my_side: "operator", deal_status: "active", amount_pounds: 50000, start_on: "2026-01-01", due_on: "2027-01-01",
  terms_match: true, outcome: "outstanding", next_step_pos: 4, next_step_title: "Property project started", next_step_status: "pending",
  delay_reported: false, disputed: false, transfer_confirmed: true, ...o,
});

const TODAY = "2026-12-18";
const rows = [
  row({ deal_id: "a", title: "Soon", due_on: "2027-02-01", amount_pounds: 60000 }),
  row({ deal_id: "b", title: "Later", due_on: "2027-09-01", amount_pounds: 40000 }),
  row({ deal_id: "c", title: "Late", due_on: "2026-11-01", outcome: "overdue", amount_pounds: 30000 }),
  row({ deal_id: "d", title: "Done", due_on: "2026-06-01", outcome: "repaid_on_time" }),
  row({ deal_id: "e", title: "Invited", deal_status: "invited", due_on: "2027-03-01" }),
];

describe("summarise", () => {
  it("counts open, soon, overdue and repaid loans, and leaves out invites", () => {
    expect(summarise(rows, TODAY)).toEqual({
      openLoans: 3, openPounds: 130000, dueWithin90Days: 1, dueWithin90DaysPounds: 60000, overdue: 1, overduePounds: 30000, repaid: 1, awaitingOtherSide: 1,
    });
  });
  it("counts days both ways", () => {
    expect(daysUntil("2026-12-25", TODAY)).toBe(7);
    expect(daysUntil("2026-12-11", TODAY)).toBe(-7);
  });
});

describe("maturityMonths", () => {
  it("puts past-due loans first, then each month in order, open loans only", () => {
    expect(maturityMonths(rows).map((g) => [g.key, g.rows.map((r) => r.deal_id)])).toEqual([
      ["overdue", ["c"]], ["2027-02", ["a"]], ["2027-09", ["b"]],
    ]);
  });
});

describe("months", () => {
  it("moves across years and rejects junk", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(parseMonth("2026-13", "2026-12")).toBe("2026-12");
    expect(parseMonth("2026-03", "2026-12")).toBe("2026-03");
    expect(parseMonth(undefined, "2026-12")).toBe("2026-12");
  });
});

describe("reportSections", () => {
  it("says who did what, from the reader's side", () => {
    const r = (o: Partial<MonthlyReportRow>): MonthlyReportRow => ({
      deal_id: "a", title: "Loan A", my_side: "operator", step_pos: 3, step_title: "Funds transferred independently", party: "operator", kind: "confirm", note: null, recorded_at: "2026-12-02T10:00:00Z", ...o,
    });
    const [s] = reportSections([r({}), r({ party: "investor", kind: "delay", note: "Bank holiday" })]);
    expect(s.lines.map((l) => l.text)).toEqual(["You confirmed: Funds transferred independently", "The investor reported a delay: Funds transferred independently"]);
    expect(s.lines[1].note).toBe("Bank holiday");
    const [asLender] = reportSections([r({ my_side: "investor" })]);
    expect(asLender.lines[0].text).toBe("The operator confirmed: Funds transferred independently");
  });
});

describe("repaymentCalendar", () => {
  it("has one all-day entry per open loan with a 14-day reminder, and escapes text", () => {
    const ics = repaymentCalendar([row({ deal_id: "x", title: "Flats, Block A; ZZ1", due_on: "2027-02-01" }), row({ outcome: "repaid_on_time" })], "Gablevest", new Date("2026-12-18T09:00:00Z"));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270201");
    expect(ics).toContain("DTEND;VALUE=DATE:20270202");
    expect(ics).toContain("TRIGGER:-P14D");
    expect(ics).toContain("SUMMARY:Repayment due: Flats\\, Block A\\; ZZ1");
    expect(ics).toContain("never holds or moves money");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});

describe("repaid without confirmed timing", () => {
  it("counts as repaid but not on time, and is in the denominator", async () => {
    const { trackRecord } = await import("./demo-data");
    const { loansFromOwnRecord } = await import("./track-record");
    const loans = loansFromOwnRecord([
      { deal_id: "x", title: "X", basis: "both", amount_pounds: 10000, start_on: "2024-01-01", due_on: "2025-01-01", terms_match: true, outcome: "repaid", delay_reported: false, disputed: false, dispute_settled: false, lender_ref: 1 },
    ]);
    const t = trackRecord(loans);
    expect(t.onTime).toBe(0);
    expect(t.closed).toBe(1);
    expect(t.repaidPounds).toBe(10000);
    expect(summarise([row({ outcome: "repaid" })], TODAY).repaid).toBe(1);
  });
});
