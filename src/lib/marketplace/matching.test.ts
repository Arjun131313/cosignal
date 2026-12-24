import { describe, expect, it } from "vitest";
import { DEVELOPMENTS, developmentBySlug } from "./developments";
import { filterDevelopments } from "./filters";
import { DEMO_PREFERENCES as P, matchDevelopment, matchesFor, matchesHref, mustHaveFilters, slugsBehindLink, whyShown } from "./matching";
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
});
