import { describe, expect, it } from "vitest";
import { FLAG_LABELS, MEMBER_INTEGRITY_NOTICE, parseReview } from "./integrity";

describe("integrity wording", () => {
  it("never tells members which check fired or accuses anyone", () => {
    for (const n of Object.values(MEMBER_INTEGRITY_NOTICE)) {
      const text = `${n.title} ${n.body}`.toLowerCase();
      for (const word of ["surname", "email", "domain", "director", "linked", "link between", "independent", "fraud", "fake", "guarantee", "credit check", "audit"]) {
        expect(text).not.toContain(word);
      }
    }
  });
  it("labels every flag kind for staff", () => {
    expect(Object.keys(FLAG_LABELS).sort()).toEqual(["fast_repayment", "lender_is_officer", "shared_surname"]);
  });
});

describe("parseReview", () => {
  it("accepts a complete review", () => {
    expect(parseReview({ flagId: "12", outcome: "cleared", reason: "  Unrelated, checked the register.  " })).toEqual({
      ok: true,
      value: { flagId: 12, outcome: "cleared", reason: "Unrelated, checked the register." },
    });
  });
  it("rejects bad ids, outcomes and short reasons", () => {
    expect(parseReview({ flagId: "x", outcome: "cleared", reason: "fine fine" }).ok).toBe(false);
    expect(parseReview({ flagId: "1", outcome: "delete", reason: "fine fine" }).ok).toBe(false);
    expect(parseReview({ flagId: "1", outcome: "upheld", reason: "ok" }).ok).toBe(false);
    expect(parseReview({ flagId: "1", outcome: "upheld", reason: "x".repeat(1001) }).ok).toBe(false);
  });
});
