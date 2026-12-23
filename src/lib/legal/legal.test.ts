import { describe, expect, it } from "vitest";
import { LEGAL, LEGAL_PUBLISHED, blanks } from ".";

describe("privacy notice and member terms", () => {
  it("finds the blanks, including inside tables and lists", () => {
    const doc = { title: "", intro: "", sections: [{ title: "a", body: ["x [one]", { bullets: ["[two]"] }, { head: ["h"], rows: [["y", "[3 months, to be confirmed]"]] }] }] };
    expect(blanks(doc)).toEqual(["[one]", "[two]", "[3 months, to be confirmed]"]);
  });

  it("cannot be published with a blank left in", () => {
    if (LEGAL_PUBLISHED) expect(Object.values(LEGAL).flatMap(blanks)).toEqual([]);
    else expect(blanks(LEGAL.privacy).length).toBeGreaterThan(0);
  });
});
