import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEVELOPMENTS, placeLabel } from "./marketplace";
import { PHOTO_CREDITS } from "./marketplace/photo-credits";
import { SEARCH_ITEMS, quickSearch } from "./quick-search";

describe("quick search", () => {
  it("suggests pages before anything is typed", () => {
    expect(quickSearch("  ").map((i) => i.href)).toContain("/marketplace");
  });
  it("finds an operator by company, person or town", () => {
    for (const q of ["fernhollow", "FERN", "ZZ000042"]) expect(quickSearch(q).some((i) => i.href === "/marketplace/operators/fernhollow")).toBe(true);
  });
  it("puts the operator first when their name is what was typed", () => {
    expect(quickSearch("fernhollow")[0].href).toBe("/marketplace/operators/fernhollow");
  });
  it("needs every word and finds developments by place and strategy", () => {
    expect(quickSearch("nottingham hmo").map((i) => i.href)).toContain("/marketplace/developments/sneinton-seven-bed-hmo");
    expect(quickSearch("nottingham zebra")).toEqual([]);
  });
  it("finds a development by full postcode or district", () => {
    for (const q of ["NG2 4AB", "ng2"]) expect(quickSearch(q).map((i) => i.href)).toEqual(["/marketplace/developments/sneinton-seven-bed-hmo"]);
  });
  it("has one entry per address", () => {
    expect(new Set(SEARCH_ITEMS.map((i) => i.href)).size).toBe(SEARCH_ITEMS.length);
  });
});

describe("listing presentation", () => {
  it("never repeats a place name", () => {
    for (const d of DEVELOPMENTS) {
      const parts = placeLabel(d.place, true).split(", ");
      expect(new Set(parts).size, placeLabel(d.place, true)).toBe(parts.length);
    }
  });
  it("gives every development its own lead photo, credited and on disk", () => {
    const leads = DEVELOPMENTS.map((d) => d.photos[0]);
    expect(new Set(leads).size).toBe(leads.length);
    for (const p of leads) {
      expect(PHOTO_CREDITS.some((c) => c.file === p), p).toBe(true);
      for (const s of ["", "-sm"]) expect(existsSync(`public/photos/${p}${s}.webp`), p + s).toBe(true);
    }
  });
});
