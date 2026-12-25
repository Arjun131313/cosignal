import { describe, expect, it } from "vitest";
import { EXAMPLE_LOANS, trackRecord } from "../demo-data";
import { INVESTOR_LOANS, OPERATOR_REPAYMENTS } from "./dashboards";
import { DEVELOPMENTS, developmentBySlug } from "./developments";
import { breakEvenFall, breakEvenValue, downside, downsideTable, exitRate, securityShort } from "./filters";
import { fundingLedger, summariseLoanBook } from "./loan-book";
import { operatorBySlug } from "./operators";

const fern = operatorBySlug("fernhollow")!;
const sneinton = developmentBySlug("sneinton-seven-bed-hmo")!;

describe("one set of Fernhollow figures", () => {
  const record = trackRecord(EXAMPLE_LOANS);

  it("the marketplace profile, shared track record and operator dashboard show the same outstanding capital", () => {
    const dashboard = OPERATOR_REPAYMENTS.filter((r) => r.state === "On track").reduce((s, r) => s + r.capital, 0);
    expect(fern.outstanding).toBe(record.outstandingPounds);
    expect(dashboard).toBe(record.outstandingPounds);
    expect(fern.outstanding).toBe(490_000);
  });

  it("raised and repaid by evidence tier add up to the loan book, never blended", () => {
    const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
    expect(sum(fern.raised)).toBe(record.borrowedPounds);
    expect(sum(fern.repaid)).toBe(record.repaidPounds);
    expect(fern.raised.self).toBe(EXAMPLE_LOANS.filter((l) => l.basis === "self_reported").reduce((s, l) => s + l.amountPounds, 0));
  });

  it("counts on-time repayment only on loans both sides confirmed", () => {
    expect(fern.loansDue).toBe(14);
    expect(fern.repaidOnTime).toBe(13);
    expect(fern.lateRepayments).toBe(1);
    expect(fern.chargesRecorded).toBe(EXAMPLE_LOANS.length);
  });

  it("the history chart adds up to the same totals", () => {
    const s = summariseLoanBook(EXAMPLE_LOANS);
    expect(s.history.reduce((a, y) => a + y.raised, 0)).toBe(record.borrowedPounds);
    expect(s.history.reduce((a, y) => a + y.repaid, 0)).toBe(record.repaidPounds);
  });

  it("the demonstration investor's Fernhollow loans are in the loan book", () => {
    for (const l of INVESTOR_LOANS.filter((x) => x.operatorSlug === "fernhollow")) {
      const match = EXAMPLE_LOANS.find((b) => b.lender === "Lender L" && b.developmentSlug === l.developmentSlug);
      expect(match?.amountPounds, l.developmentSlug).toBe(l.capital);
      expect(match?.due).toBe(l.due);
    }
  });

  it("a completed listing's loans equal its funding need", () => {
    const beeston = developmentBySlug("beeston-five-bed-hmo")!;
    const total = EXAMPLE_LOANS.filter((l) => l.developmentSlug === beeston.slug).reduce((s, l) => s + l.amountPounds, 0);
    expect(total).toBe(beeston.fundingRequired);
  });

  it("hides the investor count below three and never counts self-reported loans", () => {
    const base = EXAMPLE_LOANS.find((l) => l.ref === "L20")!;
    expect(fundingLedger(sneinton, [base])).toMatchObject({ confirmed: 40_000, investors: null });
    expect(fundingLedger(sneinton, [base, { ...base, ref: "X", lender: "Lender Z" }]).investors).toBeNull();
    expect(fundingLedger(sneinton, [{ ...base, basis: "self_reported" }])).toMatchObject({ confirmed: 0, recorded: false, stillSought: 320_000 });
  });

  it("splits the Sneinton money into needed, confirmed, received and still sought", () => {
    expect(fundingLedger(sneinton)).toEqual({
      requirement: 320_000,
      confirmed: 150_000,
      received: 150_000,
      undrawn: 0,
      repaid: 0,
      outstanding: 150_000,
      stillSought: 170_000,
      investors: 3,
      recorded: true,
    });
  });

  it("keeps money agreed apart from money received, and capital repaid apart from both", () => {
    const base = EXAMPLE_LOANS.find((l) => l.ref === "L20")!;
    const l = fundingLedger(sneinton, [{ ...base, amountPounds: 100_000, receivedPounds: 60_000, repaidPounds: 10_000 }]);
    expect(l).toMatchObject({ confirmed: 100_000, received: 60_000, undrawn: 40_000, repaid: 10_000, outstanding: 50_000, stillSought: 220_000 });
  });

  it("shows a completed project's loans as history, with nothing sought", () => {
    expect(fundingLedger(developmentBySlug("beeston-five-bed-hmo")!)).toMatchObject({ confirmed: 290_000, repaid: 290_000, outstanding: 0, stillSought: null });
  });

  it("never mixes one project's loans into another's", () => {
    const book = EXAMPLE_LOANS.filter((l) => l.outcome === "outstanding").reduce((s, l) => s + l.amountPounds, 0);
    expect(book).toBe(490_000);
    expect(fundingLedger(sneinton).outstanding).toBeLessThan(book);
  });
});

describe("refinance downside (Sneinton HMO, as checked by the outside review)", () => {
  it("uses the review's cost stack", () => {
    expect(sneinton.purchasePrice + sneinton.refurbBudget + sneinton.otherCosts).toBe(398_000);
    expect(sneinton.operatorContribution).toBe(78_000);
    expect(sneinton.fundingRequired).toBe(320_000);
    expect(exitRate(sneinton)).toBe(0.7);
  });

  it("models 70% refinance proceeds against £320,000 principal", () => {
    const rows = downsideTable(sneinton).map((r) => [r.exitProceeds, r.surplus]);
    expect(rows).toEqual([
      [364_000, 44_000],
      [327_600, 7_600],
      [291_200, -28_800],
      [254_800, -65_200],
    ]);
  });

  it("gives the break-even fall and value", () => {
    expect(breakEvenFall(sneinton)).toBeCloseTo(1 - 320 / 364, 6);
    expect(breakEvenValue(sneinton)).toBe(457_143);
  });

  it("repays existing borrowing before private capital", () => {
    const withFirstCharge = { ...sneinton, existingBorrowing: 100_000 };
    expect(downside(withFirstCharge, 0).surplus).toBe(364_000 - 100_000 - 320_000);
  });

  it("allows for selling costs on a sale exit", () => {
    const sale = DEVELOPMENTS.find((d) => d.exit.route === "Sale")!;
    expect(downside(sale, 0).exitProceeds).toBe(Math.round(sale.gdv * 0.97));
  });

  it("every refinance exit states its loan to value in the wording", () => {
    for (const d of DEVELOPMENTS) {
      if (d.exit.route !== "Refinance") continue;
      expect(d.exit.detail, d.slug).toContain(`${Math.round(d.exit.ltv * 100)}%`);
    }
  });
});

describe("security labels", () => {
  it("are derived from the listing so the homepage cannot disagree with it", () => {
    const greenwich = developmentBySlug("greenwich-twelve-apartments")!;
    expect(greenwich.security).toBe("Second legal charge");
    expect(securityShort(greenwich.security)).toBe("2nd charge");
  });
});
