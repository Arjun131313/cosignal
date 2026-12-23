import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REVIEW_POINTS, readScores, scoreLines } from "./reviews";

describe("review points", () => {
  it("match the names the database accepts", () => {
    const sql = readFileSync("supabase/migrations/20261223000470_blind_reviews_and_pauses.sql", "utf8");
    for (const side of ["investor", "operator"] as const) {
      const list = sql.match(new RegExp(`when '${side}' then array\\[([^\\]]+)\\]`))![1];
      expect(list.replaceAll("'", "").split(", ")).toEqual(REVIEW_POINTS[side].map(([k]) => k));
    }
  });
  it("needs a whole number from 1 to 5 for every point", () => {
    const all = (v: string) => () => v;
    expect(readScores("operator", all("4"))).toEqual({ reliability: 4, communication: 4, professionalism: 4, timeliness: 4, kept_commitments: 4 });
    for (const bad of ["", "0", "6", "4.5", "x"]) expect(readScores("operator", all(bad))).toBeNull();
    expect(readScores("operator", (n) => (n === "score_timeliness" ? "" : "3"))).toBeNull();
  });
  it("shows nothing for a review written before there were points", () => {
    expect(scoreLines("investor", null)).toEqual([]);
    expect(scoreLines("investor", { communication: 2, unknown: 5 })).toEqual([{ label: "Communication", score: 2 }]);
  });
});
