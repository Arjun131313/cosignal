import { describe, expect, it } from "vitest";
import { isActiveDirector, nameTokens, namesMatch } from "./match";

describe("nameTokens", () => {
  it("reorders Companies House 'SURNAME, Forenames' and normalises", () => {
    expect(nameTokens("TESTER, Alex Jordan")).toEqual(["alex", "jordan", "tester"]);
  });
  it("drops titles, suffixes, accents and punctuation", () => {
    expect(nameTokens("Dr Zoë O'Example-Smith OBE")).toEqual(["zoe", "oexamplesmith"]);
  });
});

describe("namesMatch", () => {
  it.each([
    ["Alex Tester", "TESTER, Alex Jordan", true],
    ["alex jordan tester", "TESTER, Alex Jordan", true],
    ["Mr Alex Tester", "TESTER, Alex", true],
    ["Zoe Sample", "SAMPLE, Zoë", true],
    ["Alex Tester", "TESTER, Alexandra", false],
    ["Morgan Tester", "TESTER, Alex", false],
    ["Tester", "TESTER, Alex", false],
    ["", "TESTER, Alex", false],
  ])("%s vs %s -> %s", (member, officer, expected) => {
    expect(namesMatch(member, officer)).toBe(expected);
  });
});

describe("isActiveDirector", () => {
  it("counts directors without a resignation date", () => {
    expect(isActiveDirector({ officer_role: "director" })).toBe(true);
    expect(isActiveDirector({ officer_role: "director", resigned_on: "2020-01-01" })).toBe(false);
    expect(isActiveDirector({ officer_role: "secretary" })).toBe(false);
    expect(isActiveDirector({ officer_role: "llp-designated-member", resigned_on: null })).toBe(true);
  });
});
