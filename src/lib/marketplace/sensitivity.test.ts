import { describe, expect, it } from "vitest";
import { DEVELOPMENTS } from ".";
import { applyScenario, defaultAssumptions, matchesListingDownside, scenarioOf, sensitivity, type Assumptions } from "./sensitivity";

const hmo = DEVELOPMENTS.find((d) => d.slug === "sneinton-seven-bed-hmo")!;
const base = defaultAssumptions(hmo);

/** The same assumptions at each standard fall in value. */
const sensitivityGrid = (d: Parameters<typeof sensitivity>[0], a: Assumptions) => [0, 0.1, 0.2, 0.3].map((valueFall) => sensitivity(d, { ...a, valueFall }));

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
    expect(sensitivity(hmo, { ...base, valueFall: s.breakEvenFall! }).surplus).toBeGreaterThanOrEqual(-1);
  });

  it("lowers the refinance proceeds when the lender lends less", () => {
    expect(sensitivity(hmo, { ...base, refinanceLtv: 0.6 }).exitProceeds).toBe(312_000);
  });

  it("checks interest cover only when the visitor gives rent and a test rate", () => {
    expect(sensitivity(hmo, base).interestCover).toBeNull();
    const s = sensitivity(hmo, { ...base, monthlyRent: 4_200, refinanceRate: 0.08 });
    expect(s.interestCover).toBeCloseTo((4_200 * 12) / (364_000 * 0.08), 5);
  });

  it("limits a refinance to what the rent supports: £1,000 a month at 8% and 125% cover raises £120,000, not £364,000", () => {
    const s = sensitivity(hmo, { ...base, monthlyRent: 1_000, refinanceRate: 0.08, requiredCover: 1.25 });
    expect(s.valueCapacity).toBe(364_000);
    expect(s.rentCapacity).toBe(120_000);
    expect(s.exitProceeds).toBe(120_000);
    expect(s.limitedBy).toBe("rent");
    expect(s.principalShortfall).toBe(200_000);
    expect(s.surplus).toBe(-200_000);
    expect(s.interestCover).toBeCloseTo(0.412, 3);
    expect(s.breakEvenValue).toBeNull();
    // 320,000 x 8% x 1.25 / 12
    expect(s.breakEvenRent).toBe(2_667);
  });

  it("uses the value limit when the rent supports more", () => {
    const s = sensitivity(hmo, { ...base, monthlyRent: 4_200, refinanceRate: 0.08 });
    expect(s.rentCapacity).toBe(504_000);
    expect(s.exitProceeds).toBe(364_000);
    expect(s.limitedBy).toBe("value");
  });

  it("calls the rent limit unknown, not passed, while any input is missing", () => {
    for (const gap of [{ monthlyRent: 0 }, { refinanceRate: 0 }, { requiredCover: 0 }]) {
      const s = sensitivity(hmo, { ...base, monthlyRent: 1_000, refinanceRate: 0.08, requiredCover: 1.25, ...gap });
      expect(s.rentCapacity).toBeNull();
      expect(s.limitedBy).toBe("untested");
    }
  });

  it("applies the rent limit at every fall in value", () => {
    const rows = sensitivityGrid(hmo, { ...base, monthlyRent: 2_500, refinanceRate: 0.08 }).map((r) => r.exitProceeds);
    expect(rows).toEqual([300_000, 300_000, 291_200, 254_800]);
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

  it("applies named scenarios to the listing, keeping what the visitor typed", () => {
    const typed = { ...base, monthlyRent: 4_200, refinanceRate: 0.08, interestRate: 0.1 };
    const severe = applyScenario(hmo, typed, "severe");
    expect(severe).toMatchObject({ valueFall: 0.2, costOverrun: 0.25, delayMonths: 9, refinanceLtv: 0.6, monthlyRent: 4_200, interestRate: 0.1 });
    // £416,000 at 60% = £249,600. Owed: £320,000 + £36,250 overrun + 21 months of 10% on £320,000 = £56,000.
    expect(sensitivity(hmo, severe)).toMatchObject({ exitProceeds: 249_600, owedAtExit: 412_250, surplus: -162_650 });
    expect(scenarioOf(hmo, severe)).toBe("severe");
    expect(scenarioOf(hmo, { ...severe, delayMonths: 8 })).toBeNull();
    expect(scenarioOf(hmo, base)).toBe("base");
  });

  it("makes each scenario worse than the last for every listing", () => {
    for (const d of DEVELOPMENTS) {
      const [a, b, c] = (["base", "moderate", "severe"] as const).map((k) => sensitivity(d, applyScenario(d, defaultAssumptions(d), k)).surplus);
      expect(a).toBeGreaterThan(b);
      expect(b).toBeGreaterThan(c);
    }
  });
});
