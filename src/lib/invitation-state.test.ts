import { describe, expect, it } from "vitest";
import { asRole, invitationWords } from "./invitation-state";

describe("invitation wording", () => {
  it("has words for every state, and only a ready one invites", () => {
    for (const state of ["used", "replaced", "withdrawn", "expired", "wrong_email", "unknown"] as const) expect(invitationWords({ state }).title).not.toMatch(/^You are invited/);
    expect(invitationWords({ state: "ready", side: "operator", email_hint: "n…@example.test", expires_at: "2027-03-03T12:00:00Z" })).toEqual({
      title: "You are invited to join as an operator",
      text: "It was sent to n…@example.test, and only that address can use it. It works once, and runs out on 3 March 2027.",
    });
  });
  it("uses the right article", () => expect([asRole("investor"), asRole("builder")]).toEqual(["an investor", "a builder"]));
});
