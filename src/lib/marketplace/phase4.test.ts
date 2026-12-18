import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, EXAMPLE_DRAFT, draftDownside, draftFunding, draftProblems, returnClaim } from "./listing-draft";
import { INVESTOR_PROFILES, filterInvestors, investorsMatching, NO_INVESTOR_FILTERS } from "./investors";
import { DEVELOPMENTS } from "./developments";
import { downsideTable } from "./filters";

describe("listing drafts", () => {
  it("derives the funding sought from the cost stack", () => {
    // 190k + 85k + 25k = 300k, less 60k of the operator's own money.
    expect(draftFunding(EXAMPLE_DRAFT)).toBe(240_000);
    expect(draftProblems(EXAMPLE_DRAFT)).toEqual([]);
  });

  it("an empty draft explains everything that is missing", () => {
    const fields = draftProblems(EMPTY_DRAFT).map((p) => p.field);
    expect(fields).toEqual(expect.arrayContaining(["title", "strategy", "propertyType", "town", "region", "purchasePrice", "gdv", "costs"]));
  });

  it("refuses rates, returns and guarantees in the title or summary", () => {
    for (const bad of ["12% fixed", "Great returns", "Guaranteed exit", "8 per cent interest", "Safe HMO", "High yield", "Earn monthly", "Big profits", "Capital protected"]) {
      expect(returnClaim(bad), bad).not.toBeNull();
      expect(draftProblems({ ...EXAMPLE_DRAFT, summary: bad }).some((p) => p.field === "summary"), bad).toBe(true);
    }
    expect(returnClaim("Six-bed HMO near the station")).toBeNull();
  });

  it("checks the smallest loan, the finished value and the refinance loan to value", () => {
    expect(draftProblems({ ...EXAMPLE_DRAFT, minimumParticipation: 5_000 }).map((p) => p.field)).toContain("minimumParticipation");
    expect(draftProblems({ ...EXAMPLE_DRAFT, gdv: 250_000 }).map((p) => p.field)).toContain("gdv");
    expect(draftProblems({ ...EXAMPLE_DRAFT, refinanceLtv: 0.9 }).map((p) => p.field)).toContain("refinanceLtv");
  });

  it("previews the same downside maths as published listings", () => {
    const d = draftDownside(EXAMPLE_DRAFT)!;
    // 380k at 75% releases 285k against 240k of principal: +45k at plan.
    expect(d.rows[0].surplus).toBe(45_000);
    expect(d.breakEven).toBeCloseTo(1 - 240_000 / 285_000, 6);
    expect(downsideTable(DEVELOPMENTS[0])).toHaveLength(d.rows.length);
  });
});

describe("investor discovery (opt-in profiles)", () => {
  it("profiles carry no names, amounts or documents", () => {
    const text = JSON.stringify(INVESTOR_PROFILES);
    expect(text).not.toMatch(/£|\d{5,}|balance|document|name/i);
    for (const x of INVESTOR_PROFILES) expect(Object.keys(x).sort()).toEqual(["checksPassed", "durationMonths", "fictional", "joined", "ref", "regions", "strategies"]);
  });

  it("filters by strategy, region, loan length and proof of funds", () => {
    expect(filterInvestors(NO_INVESTOR_FILTERS)).toHaveLength(INVESTOR_PROFILES.length);
    const hmoEm = filterInvestors({ ...NO_INVESTOR_FILTERS, strategy: "HMO", region: "East Midlands" });
    expect(hmoEm.map((x) => x.ref)).toEqual(["INV-3K7", "INV-9H3", "INV-1D6"]);
    expect(filterInvestors({ ...NO_INVESTOR_FILTERS, months: 30 }).every((x) => x.durationMonths[1] >= 30)).toBe(true);
    expect(filterInvestors({ ...NO_INVESTOR_FILTERS, fundsChecked: true }).every((x) => x.checksPassed.includes("Proof of funds"))).toBe(true);
  });

  it("matches the example listing to investors whose preferences fit", () => {
    const m = investorsMatching({ strategy: "HMO", region: "East Midlands", durationMonths: 15 });
    expect(m.map((x) => x.ref)).toEqual(["INV-3K7", "INV-9H3", "INV-1D6"]);
  });
});
