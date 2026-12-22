import { describe, expect, it } from "vitest";
import { codeFromHash, inviteLink, inviteMessage } from "./invite-link";

describe("invitation links", () => {
  it("reads a code however it is written, and nothing else", () => {
    expect(codeFromHash("#1a2b-3c4d-5e6f-7a8b")).toBe("1A2B-3C4D-5E6F-7A8B");
    expect(codeFromHash("#1A2B3C4D5E6F7A8B")).toBe("1A2B-3C4D-5E6F-7A8B");
    expect(codeFromHash("#today")).toBe("");
    expect(codeFromHash("")).toBe("");
  });
  it("keeps the code after the # so it is never sent to a server", () => {
    const link = new URL(inviteLink("https://example.test", "1A2B-3C4D-5E6F-7A8B"));
    expect(link.pathname + link.search).toBe("/invitation");
    expect(codeFromHash(link.hash)).toBe("1A2B-3C4D-5E6F-7A8B");
  });
  it("sends a past loans invitation to its own page", () => {
    expect(inviteMessage("https://example.test", "1A2B-3C4D-5E6F-7A8B", "past-loans")).toMatch(/good or bad[\s\S]*example\.test\/invitation\/past-loans#1A2B/);
  });
  it("sends a message with the link and no loan details", () => {
    const m = inviteMessage("https://example.test", "1A2B-3C4D-5E6F-7A8B");
    expect(m).toContain("https://example.test/invitation#1A2B-3C4D-5E6F-7A8B");
    expect(m).not.toMatch(/£|%/);
  });
});
