import { describe, expect, it } from "vitest";
import { dbErrorMessage } from "./db-errors";

describe("dbErrorMessage", () => {
  it("turns our own raised reasons into sentences", () => {
    expect(dbErrorMessage({ code: "22023", message: "you have already confirmed this milestone" })).toBe("You have already confirmed this milestone.");
    expect(dbErrorMessage({ code: "42501", message: "a milestone confirmed by both parties cannot be cancelled" })).toBe("A milestone confirmed by both parties cannot be cancelled.");
  });
  it("explains invalid codes and missing roles helpfully", () => {
    expect(dbErrorMessage({ code: "P0002", message: "this code is not valid or has expired" })).toContain("Ask the other party");
    expect(dbErrorMessage({ code: "42501", message: "you need the investor role to join this loan record" })).toBe("You need the investor role for this. Add it from your roles page first.");
  });
  it("hides anything that is not one of our messages", () => {
    expect(dbErrorMessage({ code: "XX000", message: "internal: relation foo" })).toBe("Something went wrong. Please try again.");
    expect(dbErrorMessage(null)).toBe("Something went wrong. Please try again.");
    expect(dbErrorMessage({ code: "42501", message: "x".repeat(200) })).toBe("Something went wrong. Please try again.");
  });
});

describe("dbErrorMessage rewrites", () => {
  it("never shows table names", () => {
    expect(dbErrorMessage({ code: "42501", message: "deal_messages is append-only (UPDATE blocked)" })).toBe("This history cannot be changed.");
    expect(dbErrorMessage({ code: "P0002", message: "no open invite of yours with that id" })).toBe("This record is no longer waiting for someone to join.");
  });
});
