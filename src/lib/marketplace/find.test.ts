import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, OPERATORS, STRATEGIES, countResults, editDistance, facetCounts, filterDevelopments, filterOperators, matchesWords, searchSuggestions, similarOperators, spellingUsed } from ".";

const ops = (q: string) => filterOperators({ ...EMPTY_FILTERS, q }).map((o) => o.slug);
const devs = (q: string) => filterDevelopments({ ...EMPTY_FILTERS, q }).map((d) => d.slug);

describe("typed searches", () => {
  it("matches several words in any order, with everyday filler ignored", () => {
    expect(ops("hmo nottingham")).toEqual(["fernhollow"]);
    expect(ops("Nottingham HMO")).toEqual(ops("hmo nottingham"));
    expect(ops("developers in Leeds")).toEqual(["ashgrove-vale"]);
    expect(ops("hmo glasgow")).toEqual([]);
  });

  it("knows plurals and the words people use for the same thing", () => {
    expect(ops("new builds")).toEqual(ops("new build"));
    expect(devs("apartments in Greenwich")).toContain("greenwich-twelve-apartments");
    expect(devs("renovation")).toEqual(expect.arrayContaining(devs("refurbishment")));
  });

  it("finds an operator by where they have built, not only by their office", () => {
    expect(ops("Walthamstow")).toEqual(["larchmere"]);
  });

  it("puts a misspelt word right and says so, but leaves real words and postcodes alone", () => {
    expect(ops("Notingham")).toEqual(["fernhollow"]);
    expect(spellingUsed("Notingham hmo")).toBe("nottingham hmo");
    expect(spellingUsed("Nottingham")).toBeNull();
    expect(spellingUsed("NG24 1AA")).toBeNull();
    expect(ops("zzzzzz")).toEqual([]);
    expect(editDistance("leeds", "loods", 2)).toBe(2);
    expect(editDistance("leeds", "leesd", 2)).toBe(1);
  });

  it("never mixes up postcode districts, alone or beside another word", () => {
    expect(devs("NG2 hmo")).toEqual(["sneinton-seven-bed-hmo"]);
    expect(devs("NG24")).toEqual([]);
    expect(matchesWords("ng2", "Newark NG24")).toBe(false);
  });

  it("finds everything when nothing is typed", () => {
    expect(ops("   ")).toHaveLength(OPERATORS.length);
  });
});

describe("counts beside each filter", () => {
  it("are what pressing the choice really leads to", () => {
    const f = { ...EMPTY_FILTERS, minYears: 10 };
    const counts = facetCounts(f, "operators", "strategies", STRATEGIES);
    for (const s of STRATEGIES) expect(counts[s]).toBe(filterOperators({ ...f, strategies: [s] }).length);
  });

  it("do not drop to nothing because of another choice in the same group", () => {
    const f = { ...EMPTY_FILTERS, strategies: ["HMO" as const] };
    expect(facetCounts(f, "operators", "strategies", STRATEGIES)["New build"]).toBe(countResults({ ...EMPTY_FILTERS, strategies: ["New build"] }, "operators"));
  });
});

describe("suggestions in the search box", () => {
  it("offers kinds, places and names, and each count is true", () => {
    const s = searchSuggestions("lon", "developments");
    const london = s.find((x) => x.label === "London")!;
    expect(london.hint).toBe(`${countResults({ ...EMPTY_FILTERS, ...london.filters }, "developments")} developments`);
    expect(london.href).toBe("/marketplace?regions=London&tab=developments");
    expect(searchSuggestions("larch", "operators")[0]).toMatchObject({ group: "Operators", href: "/marketplace/operators/larchmere" });
  });

  it("starts with the kinds of project and never offers a dead end", () => {
    expect(searchSuggestions("", "operators").map((x) => x.label)).toEqual([...STRATEGIES]);
    for (const q of ["", "new", "e", "west"]) for (const tab of ["operators", "developments"] as const) for (const x of searchSuggestions(q, tab)) expect(x.hint).not.toMatch(/^0 /);
  });
});

describe("others who do similar work", () => {
  it("shares a kind of project, never lists the operator, and ignores the record", () => {
    for (const o of OPERATORS)
      for (const x of similarOperators(o)) {
        expect(x.operator.slug).not.toBe(o.slug);
        expect(x.operator.strategies.some((s) => o.strategies.includes(s))).toBe(true);
      }
    const spoiled = similarOperators(OPERATORS[0]).map((x) => x.shared).join(" ");
    expect(spoiled).not.toMatch(/repaid|rated|best|top/i);
  });
});
