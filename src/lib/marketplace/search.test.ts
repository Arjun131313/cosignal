import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, FERNHOLLOW_LOANS, FERNHOLLOW_SUMMARY, LOAN_VIEWS, filterChips, filterDevelopments, filterOperators, operatorBySlug, readSearch, searchQuery, suggestions } from ".";

const F = { ...EMPTY_FILTERS, strategies: ["HMO" as const], maxDuration: 12, minYears: 5, q: "Nottingham" };

describe("searches in words", () => {
  it("has one chip for each filter in use, and taking one off leaves the rest", () => {
    const chips = filterChips(F, "developments");
    expect(chips.map((c) => c.label)).toEqual(["“Nottingham”", "HMO", "12 months or shorter", "5 or more years"]);
    expect(chips[1].without(F)).toEqual({ ...F, strategies: [] });
    expect(filterChips(EMPTY_FILTERS, "developments")).toEqual([]);
  });

  it("leaves loan filters off the operator list, which ignores them", () => {
    expect(filterChips(F, "operators").map((c) => c.label)).not.toContain("12 months or shorter");
  });

  it("offers single changes that bring results, with the true count, and never applies one", () => {
    const none = { ...F, maxMinimum: 1 };
    const before = structuredClone(none);
    expect(filterDevelopments(none)).toHaveLength(0);
    for (const s of suggestions(none, "developments")) {
      expect(s.count).toBeGreaterThan(0);
      expect(filterDevelopments(s.without(none))).toHaveLength(s.count);
    }
    expect(suggestions(none, "developments").map((s) => s.key)).toEqual(["maxMinimum"]);
    expect(none).toEqual(before);
  });

  it("reopens exactly what was saved", () => {
    for (const tab of ["developments", "operators"] as const) {
      const s = readSearch(searchQuery(F, tab));
      expect(s.tab).toBe(tab);
      expect(s.count).toBe((tab === "operators" ? filterOperators(F) : filterDevelopments(F)).length);
    }
    expect(readSearch("").name).toBe("All developments");
  });
});

describe("the loans behind each figure", () => {
  const count = (k: keyof typeof LOAN_VIEWS) => FERNHOLLOW_LOANS.filter(LOAN_VIEWS[k].keep).length;
  it("lists as many loans as the headline says", () => {
    const o = operatorBySlug("fernhollow")!;
    expect([count("onTime"), count("due")]).toEqual([13, 14]);
    expect([count("onTime"), count("due")]).toEqual([o.repaidOnTime, o.loansDue]);
    expect(count("late")).toBe(o.lateRepayments);
    expect(FERNHOLLOW_SUMMARY).toBeTruthy();
  });
});
