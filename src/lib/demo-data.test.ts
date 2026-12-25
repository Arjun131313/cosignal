import { describe, expect, it } from "vitest";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR, maturities, monthsBetween, repaidByYear, reportingGaps, trackRecord, type ExampleLoan } from "./demo-data";
import { FOUNDING_PLACES, PLANS, priceLabel, trialLabel } from "./pricing";

describe("example data is fictional and internally consistent", () => {
  it("uses a ZZ company number that Companies House never issues", () => {
    expect(EXAMPLE_OPERATOR.companyNumber).toMatch(/^ZZ\d{6}$/);
  });

  it("never names a lender", () => {
    for (const l of EXAMPLE_LOANS) expect(l.lender).toMatch(/^Lender [A-Z]$/);
  });

  it("repaid amounts match outcomes", () => {
    for (const l of EXAMPLE_LOANS) {
      if (l.outcome === "outstanding") expect(l.repaidPounds).toBe(0);
      if (l.outcome === "repaid_on_time" || l.outcome === "repaid_late") expect(l.repaidPounds).toBe(l.amountPounds);
      if (l.outcome === "repaid_late") expect(l.monthsLate).toBeGreaterThan(0);
    }
  });
});

describe("trackRecord", () => {
  const all = trackRecord(EXAMPLE_LOANS);

  it("adds up: borrowed = repaid + outstanding", () => {
    expect(all.borrowedPounds).toBe(all.repaidPounds + all.outstandingPounds);
    expect(all.loans).toBe(EXAMPLE_LOANS.length);
    expect(all.byBasis.self_reported + all.byBasis.both + all.byBasis.verified).toBe(all.loans);
  });

  it("counts late repayments and repeat lenders", () => {
    expect(all.late).toBe(1);
    expect(all.defaulted).toBe(0);
    expect(all.closed).toBe(all.onTime + all.late + all.defaulted + all.overdue);
    // Lenders A, B, C, E, H and L lent more than once.
    expect(all.repeatLenders).toBe(6);
  });

  it("can be limited to confirmed loans so self-reported ones do not inflate the record", () => {
    const confirmed = trackRecord(EXAMPLE_LOANS, ["both", "verified"]);
    expect(confirmed.byBasis.self_reported).toBe(0);
    expect(confirmed.borrowedPounds).toBeLessThan(all.borrowedPounds);
  });

  it("returns no average when there are no reviews", () => {
    const loan: ExampleLoan = { ...EXAMPLE_LOANS[0], review: undefined };
    expect(trackRecord([loan]).averageReview).toBeNull();
  });

  it("keeps a default on the record", () => {
    const loan: ExampleLoan = { ...EXAMPLE_LOANS[0], outcome: "defaulted", repaidPounds: 10000 };
    const r = trackRecord([loan]);
    expect(r.defaulted).toBe(1);
    expect(r.outstandingPounds).toBe(loan.amountPounds - 10000);
  });
});

describe("reportingGaps", () => {
  it("always discloses that unrecorded loans cannot appear", () => {
    const gaps = reportingGaps(EXAMPLE_LOANS.filter((l) => l.basis !== "self_reported"), 0);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatch(/chose not to record/);
  });

  it("names self-reported loans and earlier projects", () => {
    const gaps = reportingGaps(EXAMPLE_LOANS, 3).join(" ");
    expect(gaps).toContain("3 of 22 loans were entered by the operator only");
    expect(gaps).toContain("completed 3 projects before joining");
  });
});

describe("charts and calendar", () => {
  it("groups repaid capital by year and basis", () => {
    const rows = repaidByYear(EXAMPLE_LOANS);
    expect(rows.map((r) => r.year)).toEqual(["2020", "2021", "2022", "2023", "2024", "2025", "2026"]);
    const total = rows.reduce((s, r) => s + r.self_reported + r.both + r.verified, 0);
    expect(total).toBe(trackRecord(EXAMPLE_LOANS).repaidPounds);
  });

  it("lists outstanding loans soonest first", () => {
    const due = maturities(EXAMPLE_LOANS).map((l) => l.due);
    expect(due).toEqual([...due].sort());
    expect(due).toHaveLength(6);
  });
});

describe("pricing", () => {
  it("is free for lenders and £40 for founding operators, with no commission", () => {
    expect(PLANS.find((p) => p.id === "investor")?.monthlyPounds).toBe(0);
    expect(PLANS.find((p) => p.id === "founding")?.monthlyPounds).toBe(40);
    expect(FOUNDING_PLACES).toBe(50);
    expect(PLANS.map((p) => p.monthlyPounds)).toEqual([0, 40, 59, 99, 149]);
    expect(JSON.stringify(PLANS).toLowerCase()).not.toMatch(/commission|% of|per cent of/);
  });

  it("labels prices in plain English", () => {
    expect(priceLabel({ monthlyPounds: 0 })).toBe("Free");
    expect(priceLabel({ monthlyPounds: 59 })).toBe("£59 a month");
    expect(trialLabel({ monthlyPounds: 40 })).toBe("7 days free, then £40 a month");
    expect(trialLabel({ monthlyPounds: 40 }, 14)).toBe("14 days free, then £40 a month");
    expect(trialLabel({ monthlyPounds: 0 })).toBeNull();
  });
});

describe("monthsBetween", () => {
  it("counts whole months", () => {
    expect(monthsBetween("2026-12-01", "2027-04-15")).toBe(4);
    expect(monthsBetween("2026-12-20", "2027-01-10")).toBe(0);
    expect(monthsBetween("2027-01-01", "2026-12-01")).toBe(-1);
  });
});
