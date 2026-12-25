import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATEGORIES, EMPTY_FILTERS, OPERATORS, categoryFilters, categoryHref, categoryOn, filterDevelopments, filterOperators, filtersFromParams, readSearch, repaymentCells, sortOperators, tabFromParams } from ".";
import { addList, putIn, readShortlists, removeList } from "@/components/market/shortlists";
import { exceptionsFor } from "@/components/market/operator-facts";

describe("the repayment strip", () => {
  it("has one block for every loan that fell due, problems included", () => {
    for (const o of OPERATORS) {
      const cells = repaymentCells(o);
      expect(cells).toHaveLength(o.loansDue);
      expect(cells.filter((c) => c === "late")).toHaveLength(o.lateRepayments);
      expect(cells.filter((c) => c === "default")).toHaveLength(o.defaults);
    }
  });
});

describe("problems on a record", () => {
  it("are never left out", () => {
    for (const o of OPERATORS) {
      const words = exceptionsFor(o).map((x) => x.text).join("; ");
      if (o.defaults) expect(words).toContain(`${o.defaults} default`);
      if (o.lateRepayments) expect(words).toContain(`${o.lateRepayments} late`);
      if (o.disputes.open) expect(words).toContain(`${o.disputes.open} open dispute`);
      if (o.chargesRecorded < o.chargesRegistered) expect(words).toContain("not shown");
    }
  });
});

it("every operator has a portrait", () => {
  for (const o of OPERATORS) expect(existsSync(`public/people/${o.slug}.webp`), o.slug).toBe(true);
});

describe("which list opens first", () => {
  it("is operators, unless the address filters on something only a development has", () => {
    expect(tabFromParams({})).toBe("operators");
    expect(tabFromParams({ strategies: "HMO" })).toBe("operators");
    expect(tabFromParams({ maxMinimum: "10000" })).toBe("developments");
    expect(tabFromParams({ tab: "operators", maxMinimum: "10000" })).toBe("operators");
  });
  it("keeps searches saved before the change on developments", () => {
    expect(readSearch("strategies=HMO").tab).toBe("developments");
    expect(readSearch("strategies=HMO").href).toContain("tab=developments");
  });
  it("puts the newest member first under Recently joined", () => {
    const dates = sortOperators(OPERATORS, "joined").map((o) => o.memberSince);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});

describe("quick categories", () => {
  it("each find something, and the link says the same as the button", () => {
    for (const c of CATEGORIES) {
      const f = categoryFilters(c);
      const tab = c.tab ?? "operators";
      expect((tab === "operators" ? filterOperators(f) : filterDevelopments(f)).length, c.label).toBeGreaterThan(0);
      const p = Object.fromEntries(new URL(categoryHref(c), "http://x").searchParams);
      expect(tabFromParams(p)).toBe(tab);
      expect(filtersFromParams(p)).toEqual(f);
    }
  });
  it("is lit only while the filters are exactly its own", () => {
    const hmo = CATEGORIES[0];
    expect(categoryOn(hmo, "operators", categoryFilters(hmo), "track-record")).toBe(true);
    expect(categoryOn(hmo, "operators", { ...categoryFilters(hmo), q: "x" }, "track-record")).toBe(false);
    expect(categoryOn(hmo, "operators", EMPTY_FILTERS, "track-record")).toBe(false);
  });
});

describe("shortlists", () => {
  const one = { names: ["To call"], of: {} };
  it("refuse an empty or repeated name", () => {
    expect(typeof addList(one, "  ")).toBe("string");
    expect(typeof addList(one, "to CALL")).toBe("string");
    expect(addList(one, " Leeds ")).toMatchObject({ names: ["To call", "Leeds"] });
  });
  it("hold an item in one list at a time, and let it go with the list", () => {
    const s = putIn(one, "operators/x", "To call");
    expect(s.of).toEqual({ "operators/x": "To call" });
    expect(putIn(s, "operators/x", "").of).toEqual({});
    expect(removeList(s, "To call")).toEqual({ names: [], of: {} });
  });
  it("ignore anything broken in storage", () => {
    expect(readShortlists("nonsense")).toEqual({ names: [], of: {} });
    expect(readShortlists(null)).toEqual({ names: [], of: {} });
    expect(readShortlists('{"names":["A",3],"of":{"operators/x":"A","operators/y":"B"}}')).toEqual({ names: ["A"], of: { "operators/x": "A" } });
  });
});
