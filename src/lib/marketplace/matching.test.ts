import { describe, expect, it } from "vitest";
import { DEVELOPMENTS, developmentBySlug } from "./developments";
import { filterDevelopments } from "./filters";
import { DEMO_PREFERENCES as P, describePreferences, preferencesProblem, matchDevelopment, matchesFor, matchesHref, mustHaveFilters, slugsBehindLink, whyShown } from "./matching";
import { filtersFromParams } from "./params";

const dev = (slug: string) => developmentBySlug(slug)!;

describe("matching an investor's preferences", () => {
  it("leaves out Glasgow and London for an investor who wants the North and Midlands", () => {
    const slugs = matchesFor(P).map((m) => m.development.slug);
    expect(slugs).not.toContain("govanhill-tenement-flats");
    expect(slugs).not.toContain("walthamstow-garden-flat");
    expect(slugs).toContain("selly-oak-six-bed-hmo");
    for (const m of matchesFor(P)) {
      expect(P.regions.values).toContain(m.development.place.region);
      expect(m.development.durationMonths).toBeGreaterThanOrEqual(9);
      expect(m.development.durationMonths).toBeLessThanOrEqual(18);
      expect(m.development.status).toBe("Seeking capital");
    }
  });

  it("says why an exact match is shown", () => {
    const m = matchDevelopment(dev("sneinton-seven-bed-hmo"), P)!;
    expect(m.kind).toBe("exact");
    expect(whyShown(m)).toBe("Matches your East Midlands preference, £25,000 loan size, HMO strategy and 12-month duration.");
  });

  it("says plainly what a partial match does not meet", () => {
    const m = matchDevelopment(dev("fulwood-six-townhouses"), P)!;
    expect(m.kind).toBe("partial");
    expect(m.unmet).toEqual(["The strategy is New build, not HMO, BRRR or Refurbishment."]);
  });

  it("never relaxes a must-have, one month or one pound over included", () => {
    const base = dev("sneinton-seven-bed-hmo");
    expect(matchDevelopment({ ...base, durationMonths: 19 }, P)).toBeNull();
    expect(matchDevelopment({ ...base, durationMonths: 8 }, P)).toBeNull();
    expect(matchDevelopment({ ...base, minimumParticipation: 25_001 }, P)).toBeNull();
    expect(matchDevelopment({ ...base, durationMonths: 9, minimumParticipation: 25_000 }, P)?.kind).toBe("exact");
    expect(matchDevelopment({ ...base, durationMonths: 18 }, P)?.kind).toBe("exact");
  });

  it("puts exact matches before partial ones", () => {
    const kinds = matchesFor(P).map((m) => m.kind);
    expect(kinds).toEqual([...kinds].sort());
    expect(kinds).toContain("partial");
  });

  it("the see-all link opens exactly the same developments", () => {
    expect([...slugsBehindLink(P)].sort()).toEqual(matchesFor(P).map((m) => m.development.slug).sort());
    const fromAddress = filtersFromParams(Object.fromEntries(new URLSearchParams(matchesHref(P).split("?")[1])));
    expect(fromAddress).toEqual(mustHaveFilters(P));
    expect(filterDevelopments(fromAddress, DEVELOPMENTS)).toHaveLength(matchesFor(P).length);
  });

  it("checks borrowing, security and experience only when asked to", () => {
    const base = dev("sneinton-seven-bed-hmo");
    expect(matchDevelopment(base, { ...P, leverage: { value: 1, strength: "flexible" } })?.kind).toBe("exact");
    expect(matchDevelopment(base, { ...P, leverage: { value: 1, strength: "prefer" } })?.unmet[0]).toMatch(/^Borrowing is [\d.]+% of the finished value, over your 1%\.$/);
    expect(matchDevelopment(base, { ...P, leverage: { value: 1, strength: "must" } })).toBeNull();
    expect(matchDevelopment(base, { ...P, security: { values: ["Debenture"], strength: "must" } })).toBeNull();
    expect(matchDevelopment(base, { ...P, experience: { value: 14, strength: "must" } })).not.toBeNull();
    expect(matchDevelopment(base, { ...P, experience: { value: 15, strength: "must" } })).toBeNull();
  });

  it("the link agrees with the list when every preference is a must-have", () => {
    const strict = { ...P, strategies: { ...P.strategies, strength: "must" as const }, leverage: { value: 70, strength: "must" as const }, security: { ...P.security, strength: "must" as const }, experience: { value: 5, strength: "must" as const } };
    expect([...slugsBehindLink(strict)].sort()).toEqual(matchesFor(strict).map((m) => m.development.slug).sort());
    expect(matchesFor(strict).every((m) => m.kind === "exact")).toBe(true);
  });

  it("puts preferences into words and refuses ones that make no sense", () => {
    expect(describePreferences(P)).toBe("Must have: in the North or Midlands; 9 to 18 months; takes a loan of £25,000. Preferred: HMO, BRRR or Refurbishment.");
    expect(preferencesProblem(P)).toBeNull();
    expect(preferencesProblem({ ...P, duration: { ...P.duration, min: 20 } })).toContain("longer than the longest");
    expect(preferencesProblem({ ...P, regions: { values: [], strength: "must" } })).toContain("at least one area");
    expect(preferencesProblem({ ...P, regions: { values: [], strength: "flexible" } })).toBeNull();
  });
});
