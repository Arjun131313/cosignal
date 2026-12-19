import { describe, expect, it } from "vitest";
import { DEVELOPMENTS } from ".";
import { defaultAssumptions, matchesListingDownside, sensitivity, sensitivityGrid } from "./sensitivity";

const hmo = DEVELOPMENTS.find((d) => d.slug === "sneinton-seven-bed-hmo")!;
const base = defaultAssumptions(hmo);

describe("sensitivity analysis", () => {
  it("reproduces the outside review's refinance table for the Nottingham HMO", () => {
    const rows = sensitivityGrid(hmo, base).map((r) => [r.finishedValue, r.exitProceeds, r.surplus]);
    expect(rows).toEqual([
      [520_000, 364_000, 44_000],
      [468_000, 327_600, 7_600],
      [416_000, 291_200, -28_800],
      [364_000, 254_800, -65_200],
    ]);
  });

  it("starts with no interest, overrun or delay, matching every listing's own downside figures", () => {
    expect(base.interestRate).toBe(0);
    for (const d of DEVELOPMENTS) expect(matchesListingDownside(d)).toBe(true);
  });

  it("rolls up the visitor's own interest over the term plus any delay", () => {
    const s = sensitivity(hmo, { ...base, interestRate: 0.1, delayMonths: 6 });
    expect(s.months).toBe(18);
    expect(s.interestOwed).toBe(48_000); // 320k x 10% x 18/12
    expect(s.surplus).toBe(44_000 - 48_000);
  });

  it("treats a cost overrun as borrowing repaid ahead of private capital", () => {
    const s = sensitivity(hmo, { ...base, costOverrun: 0.2 });
    expect(s.overrunCost).toBe(29_000);
    expect(s.surplus).toBe(15_000);
    expect(s.privateCapitalRecovered).toBe(1);
    const worse = sensitivity(hmo, { ...base, costOverrun: 0.2, valueFall: 0.2 });
    expect(worse.privateCapitalRecovered).toBeCloseTo((291_200 - 29_000) / 320_000, 5);
  });

  it("finds the break-even value from everything owed at the exit", () => {
    const s = sensitivity(hmo, base);
    expect(s.breakEvenValue).toBe(Math.round(320_000 / 0.7));
    expect(sensitivity(hmo, { ...base, valueFall: s.breakEvenFall }).surplus).toBeGreaterThanOrEqual(-1);
  });

  it("lowers the refinance proceeds when the lender lends less", () => {
    expect(sensitivity(hmo, { ...base, refinanceLtv: 0.6 }).exitProceeds).toBe(312_000);
  });

  it("checks interest cover only when the visitor gives rent and a test rate", () => {
    expect(sensitivity(hmo, base).interestCover).toBeNull();
    const s = sensitivity(hmo, { ...base, monthlyRent: 4_200, refinanceRate: 0.08 });
    expect(s.interestCover).toBeCloseTo((4_200 * 12) / (364_000 * 0.08), 5);
  });

  it("uses selling costs instead of a loan-to-value for sale exits, and clamps silly inputs", () => {
    const sale = DEVELOPMENTS.find((d) => d.exit.route === "Sale")!;
    const s = sensitivity(sale, { ...defaultAssumptions(sale), saleCost: 0.05 });
    expect(s.exitProceeds).toBe(Math.round(sale.gdv * 0.95));
    expect(s.interestCover).toBeNull();
    const silly = sensitivity(hmo, { ...base, valueFall: 5, interestRate: -1, delayMonths: 1000 });
    expect(silly.finishedValue).toBe(52_000);
    expect(silly.interestOwed).toBe(0);
    expect(silly.months).toBe(72);
  });
});
