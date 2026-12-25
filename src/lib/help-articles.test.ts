import { describe, expect, it } from "vitest";
import { HELP_ARTICLES, HELP_GROUPS, searchHelp } from "./help-articles";

describe("help centre", () => {
  it("has a unique address for each article and something in every group", () => {
    expect(new Set(HELP_ARTICLES.map((a) => a.id)).size).toBe(HELP_ARTICLES.length);
    for (const g of HELP_GROUPS) expect(HELP_ARTICLES.some((a) => a.group === g.key), g.key).toBe(true);
  });
  it("finds an article by its question first, then by its answer", () => {
    expect(searchHelp("invitation")[0].id).toBe("invitation-code");
    expect(searchHelp("backup codes").map((a) => a.id)).toContain("sign-in");
  });
  it("ignores small words and punctuation, and needs all the others", () => {
    expect(searchHelp("How do I delete my account?")[0].id).toBe("delete");
    expect(searchHelp("invitation zebra")).toEqual([]);
    expect(searchHelp("  ")).toHaveLength(HELP_ARTICLES.length);
  });
});
