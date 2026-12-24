import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXAMPLE_LOANS, trackRecord } from "../demo-data";
import { PHOTO_CREDITS } from "./photo-credits";
import {
  averageRating,
  DEVELOPMENTS,
  EMPTY_FILTERS,
  OPERATORS,
  STRATEGIES,
  developmentsFor,
  filterDevelopments,
  filterOperators,
  loanToGdv,
  onTimeRate,
  operatorBySlug,
  sortDevelopments,
  sumEvidence,
  totalCost,
  compactPounds,
  disclosureScore,
  postcodeDistrict,
  ratioPercent,
} from "./index";

const photo = (stem: string) => join(process.cwd(), "public", "photos", `${stem}.webp`);

describe("fictional marketplace data", () => {
  it("uses only ZZ company numbers (a prefix Companies House does not issue)", () => {
    for (const o of OPERATORS) {
      expect(o.companyNumber).toMatch(/^ZZ\d{6}$/);
      for (const d of o.directorHistory) expect(d.number).toMatch(/^ZZ\d{6}$/);
      expect(o.fictional).toBe(true);
    }
  });

  it("has unique slugs", () => {
    expect(new Set(OPERATORS.map((o) => o.slug)).size).toBe(OPERATORS.length);
    expect(new Set(DEVELOPMENTS.map((d) => d.slug)).size).toBe(DEVELOPMENTS.length);
  });

  it("covers every strategy the brief asks for", () => {
    for (const s of STRATEGIES) expect(DEVELOPMENTS.some((d) => d.strategy === s)).toBe(true);
  });

  it("links every development to a real fictional operator, and every operator has at least one development", () => {
    for (const d of DEVELOPMENTS) expect(operatorBySlug(d.operatorSlug)).toBeDefined();
    for (const o of OPERATORS) expect(developmentsFor(o.slug).length).toBeGreaterThan(0);
  });

  it("makes the funding requirement add up from the cost stack", () => {
    for (const d of DEVELOPMENTS) {
      expect(d.fundingRequired).toBe(Math.max(0, totalCost(d) - d.operatorContribution - d.existingBorrowing));
      expect(d.useOfFunds.reduce((s, m) => s + m.amount, 0)).toBe(d.fundingRequired);
      expect(d.gdv).toBeGreaterThan(totalCost(d) * 0.9);
      expect(loanToGdv(d)).toBeLessThan(1);
    }
  });

  it("never shows an interest rate, yield or return", () => {
    const banned = /(\d+(\.\d+)?\s?%\s?(a year|p\.?a|return|yield|interest))|guaranteed|risk-free|passive income|safe investment|\byield\b|interest rate/i;
    const blob = JSON.stringify({ OPERATORS, DEVELOPMENTS });
    expect(blob).not.toMatch(banned);
  });

  it("keeps repayment counts consistent", () => {
    for (const o of OPERATORS) {
      expect(o.repaidOnTime + o.lateRepayments + o.defaults).toBeLessThanOrEqual(o.loansDue);
      expect(o.repeatInvestors).toBeLessThanOrEqual(o.totalInvestors);
      expect(sumEvidence(o.repaid)).toBeLessThanOrEqual(sumEvidence(o.raised));
      expect(o.chargesRecorded).toBeLessThanOrEqual(o.chargesRegistered);
      const rate = onTimeRate(o);
      if (rate !== null) expect(rate).toBeLessThanOrEqual(1);
    }
  });

  it("uses no photos of people, because a stock portrait is a real stranger", () => {
    expect(PHOTO_CREDITS.some((c) => c.file.startsWith("p-"))).toBe(false);
    for (const o of OPERATORS) for (const p of [o.lead, ...o.team]) expect(p).not.toHaveProperty("photo");
  });

  it("has uneven made-up data, like real operators", () => {
    const rated = OPERATORS.filter((o) => o.reviews.length > 1).map((o) => averageRating(o)!.toFixed(1));
    expect(new Set(rated).size).toBeGreaterThan(rated.length / 2);
    expect(OPERATORS.filter((o) => o.loansDue > 5 && o.repaidOnTime === o.loansDue)).toHaveLength(0);
  });

  it("shows the same Fernhollow reviews on the marketplace and the sample record", () => {
    const o = operatorBySlug("fernhollow")!;
    const record = trackRecord(EXAMPLE_LOANS);
    expect(record.reviews).toBe(o.reviews.length);
    expect(record.averageReview).toBeCloseTo(averageRating(o)!, 5);
  });

  it("ships every photo it refers to", () => {
    for (const d of DEVELOPMENTS) {
      for (const p of [...d.photos, d.before, d.after].filter(Boolean) as string[]) expect(existsSync(photo(p)), p).toBe(true);
      for (const u of d.updates) if (u.photo) expect(existsSync(photo(u.photo)), u.photo).toBe(true);
    }
  });

  it("flags selective disclosure when charges are missing", () => {
    expect(OPERATORS.some((o) => (disclosureScore(o) ?? 1) < 1)).toBe(true);
  });
});

describe("filters and sorting", () => {
  it("returns everything with no filters", () => {
    expect(filterDevelopments(EMPTY_FILTERS)).toHaveLength(DEVELOPMENTS.length);
    expect(filterOperators(EMPTY_FILTERS)).toHaveLength(OPERATORS.length);
  });

  it("filters by strategy and region", () => {
    const hmo = filterDevelopments({ ...EMPTY_FILTERS, strategies: ["HMO"] });
    expect(hmo.length).toBeGreaterThan(0);
    expect(hmo.every((d) => d.strategy === "HMO")).toBe(true);
    const scot = filterDevelopments({ ...EMPTY_FILTERS, regions: ["Scotland"] });
    expect(scot.every((d) => d.place.region === "Scotland")).toBe(true);
  });

  it("hides operators with defaults when asked for a clean record", () => {
    const clean = filterOperators({ ...EMPTY_FILTERS, repayment: "no-defaults" });
    expect(clean.every((o) => o.defaults === 0)).toBe(true);
    expect(clean.length).toBeLessThan(OPERATORS.length);
  });

  it("searches by town and company", () => {
    expect(filterDevelopments({ ...EMPTY_FILTERS, q: "nottingham" }).length).toBeGreaterThan(0);
    expect(filterOperators({ ...EMPTY_FILTERS, q: "fernhollow" })).toHaveLength(1);
  });

  it("sorts by funding need", () => {
    const s = sortDevelopments(DEVELOPMENTS, "funding-asc");
    for (let i = 1; i < s.length; i++) expect(s[i].fundingRequired).toBeGreaterThanOrEqual(s[i - 1].fundingRequired);
  });

  it("formats compact amounts", () => {
    expect(compactPounds(850_000)).toBe("£850k");
    expect(compactPounds(1_200_000)).toBe("£1.2m");
    expect(compactPounds(2_000_000)).toBe("£2m");
  });
});

describe("searching by postcode", () => {
  const found = (q: string) => filterDevelopments({ ...EMPTY_FILTERS, q }).map((d) => d.slug);
  it("finds a project from its district, a full postcode or one still being typed, in any spacing or case", () => {
    for (const q of ["NG2", "ng2", "NG2 4AB", "ng24ab", " NG2 4", "NG2 4A"]) expect(found(q), q).toEqual(["sneinton-seven-bed-hmo"]);
    expect(found("SE10 8XX")).toEqual(["greenwich-twelve-apartments"]);
  });
  it("never confuses a district with a longer or shorter one", () => {
    for (const q of ["NG24", "NG24 1AA", "NG1 5FT", "E1 6AN"]) expect(found(q), q).toEqual([]);
  });
  it("finds operators by the district of their base or of a project", () => {
    const ops = (q: string) => filterOperators({ ...EMPTY_FILTERS, q }).map((o) => o.slug);
    expect(ops("NG2 4AB")).toEqual(["fernhollow"]);
    expect(ops("PR1 2AA")).toEqual(["brackenwold"]);
  });
  it("still finds places by name", () => {
    expect(found("sneinton")).toEqual(["sneinton-seven-bed-hmo"]);
  });
  it("gives every place a district, never a full postcode", () => {
    for (const p of [...DEVELOPMENTS.map((d) => d.place), ...OPERATORS.map((o) => o.base)]) expect(postcodeDistrict(p.district)).toBe(p.district);
  });
});

describe("loan to value figures", () => {
  it("are shown to one decimal place, so 60.19% never reads as 60%", () => {
    expect(ratioPercent(0.6019)).toBe("60.2%");
    expect(ratioPercent(0.6)).toBe("60.0%");
  });
  it("never read as a round number they are above", () => {
    expect(ratioPercent(0.60001)).toBe("60.1%");
    expect(ratioPercent(0.29 * 1)).toBe("29.0%");
  });
});
