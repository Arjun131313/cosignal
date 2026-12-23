import { describe, expect, it } from "vitest";
import type { MyTrackRecordRow, SharedTrackRecordRow } from "./database.types";
import { trackRecord } from "./demo-data";
import { isShareToken, loansFromOwnRecord, loansFromShared, monthLabel, recordGaps, sharedTotals, sharedFromOwn } from "./track-record";

const own: MyTrackRecordRow[] = [
  { deal_id: "d1", title: "Loan 1", basis: "both", amount_pounds: 60000, start_on: "2024-01-15", due_on: "2025-01-15", terms_match: true, outcome: "repaid_late", delay_reported: true, disputed: false, dispute_settled: false, lender_ref: 1 },
  { deal_id: "d2", title: "Loan 2", basis: "self_reported", amount_pounds: 42000, start_on: "2026-06-01", due_on: "2028-06-01", terms_match: false, outcome: "outstanding", delay_reported: false, disputed: true, dispute_settled: false, lender_ref: 2 },
  { deal_id: "d3", title: "Loan 3", basis: "self_reported", amount_pounds: 30000, start_on: "2026-01-01", due_on: "2026-07-01", terms_match: null, outcome: "overdue", delay_reported: false, disputed: false, dispute_settled: false, lender_ref: null },
  { deal_id: "d4", title: "Loan 4", basis: "both", amount_pounds: 50000, start_on: "2025-01-01", due_on: "2026-01-01", terms_match: true, outcome: "repaid_on_time", delay_reported: false, disputed: false, dispute_settled: false, lender_ref: 1 },
];

describe("loansFromOwnRecord", () => {
  it("keeps titles and exact figures for the operator", () => {
    const loans = loansFromOwnRecord(own);
    expect(loans[0]).toMatchObject({ project: "Loan 1", amountPounds: 60000, repaidPounds: 60000, outcome: "repaid_late", basis: "both" });
    expect(loans[1].repaidPounds).toBe(0);
  });

  it("counts repeat lenders and overdue loans", () => {
    const r = trackRecord(loansFromOwnRecord(own));
    expect(r.repeatLenders).toBe(1);
    expect(r.overdue).toBe(1);
    expect(r.late).toBe(1);
    expect(r.onTime).toBe(1);
  });
});

describe("loansFromShared", () => {
  const shared: SharedTrackRecordRow[] = [
    { operator_id: "o", basis: "both", amount_pounds: 60000, start_month: "2026-03-01", due_month: "2027-03-01", outcome: "outstanding", delay_reported: false, disputed: false, dispute_settled: false, repeat_lenders: 1, repeat_lenders_confirmed: 1, terms_differ: 2 },
    { operator_id: "o", basis: "both", amount_pounds: 45000, start_month: "2025-03-01", due_month: "2026-03-01", outcome: "repaid_on_time", delay_reported: false, disputed: false, dispute_settled: false, repeat_lenders: 1, repeat_lenders_confirmed: 1, terms_differ: 2 },
  ];

  it("never shows a title or a lender, only the start month", () => {
    const [l] = loansFromShared(shared);
    expect(l.project).toBe("Loan started March 2026");
    expect(JSON.stringify(l)).not.toMatch(/title/);
  });

  it("gives no loan the same lender, so loans cannot be grouped by lender", () => {
    const loans = loansFromShared(shared);
    expect(new Set(loans.map((l) => l.lender)).size).toBe(loans.length);
    expect(trackRecord(loans).repeatLenders).toBe(0);
  });

  it("takes repeat lenders and differing terms from the database totals", () => {
    const t = sharedTotals(shared);
    expect(t.repeatLenders).toEqual({ all: 1, confirmed: 1 });
    expect(recordGaps(shared, t.termsDiffer).join(" ")).toContain("On 2 of 2 loans, the operator and the investor recorded different terms");
    expect(sharedTotals([]).termsDiffer).toBe(0);
  });
});

describe("recordGaps", () => {
  it("names each gap and always ends with the unrecorded-loans caveat", () => {
    const gaps = recordGaps(own);
    expect(gaps[0]).toBe("2 of 4 loans count as self-reported: no investor has joined, the two sides recorded different terms or have not both confirmed the funds were transferred, or a staff review is not finished.");
    expect(gaps.join(" ")).toContain("recorded different terms");
    expect(gaps.join(" ")).toContain("currently disputes");
    expect(gaps.join(" ")).toContain("A delay was reported on 1 of 4 loans");
    expect(gaps.at(-1)).toMatch(/chose not to record/);
  });

  it("keeps a settled dispute in view, for the operator and for anyone with the link", () => {
    const settled = own.map((r, i) => (i === 0 ? { ...r, dispute_settled: true } : r));
    expect(recordGaps(settled).join(" ")).toContain("1 of 4 loans had a step that was disputed and later settled.");
    expect(recordGaps(sharedFromOwn(settled)).join(" ")).toContain("later settled");
    expect(recordGaps(own).join(" ")).not.toContain("later settled");
  });

  it("still warns when there are no other gaps", () => {
    expect(recordGaps([])).toHaveLength(1);
  });
});

describe("helpers", () => {
  it("formats months and checks tokens", () => {
    expect(monthLabel("2027-04-01")).toBe("April 2027");
    expect(isShareToken("0123456789ABCDEF0123456789abcdef")).toBe(true);
    expect(isShareToken("../../etc")).toBe(false);
    expect(isShareToken("0123")).toBe(false);
  });
});

describe("a printed copy of the operator's own record", () => {
  it("rounds and hides the same things as a shared link", () => {
    const row = (over: object) => ({ deal_id: "d", title: "Secret Street", lender_ref: 1, start_on: "2025-02-14", due_on: "2026-02-14", amount_pounds: 52_000, outcome: "outstanding", basis: "both", disputed: false, dispute_settled: false, delay_reported: false, terms_match: true, ...over }) as never;
    const out = sharedFromOwn([row({}), row({ start_on: "2025-05-20", amount_pounds: 1200, basis: "self_reported", terms_match: false }), row({ lender_ref: null })]);
    expect(out[0]).toMatchObject({ start_month: "2025-05-01", amount_pounds: 5000, repeat_lenders: 1, repeat_lenders_confirmed: 0, terms_differ: 1 });
    expect(out[1].amount_pounds).toBe(50_000);
    expect(JSON.stringify(out)).not.toMatch(/Secret|52000|-14/);
  });
});
