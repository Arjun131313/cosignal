import { describe, expect, it } from "vitest";
import { BENEFITS, INVESTOR_CHECKS } from "./benefits";

const all = Object.values(BENEFITS).flatMap((a) => [...a.top, ...a.more]);

describe("benefits", () => {
  it("has six leading benefits for each side and keeps every other one from the brief", () => {
    expect(BENEFITS.lender.top).toHaveLength(6);
    expect(BENEFITS.lender.more).toHaveLength(7);
    expect(BENEFITS.operator.top).toHaveLength(6);
    expect(BENEFITS.operator.more).toHaveLength(8);
  });

  it("promises no return and nothing a check cannot show", () => {
    const words = [...all.flatMap((b) => [b.t, b.d]), BENEFITS.lender.title, BENEFITS.operator.title].join(" ");
    expect(words).not.toMatch(/%|guarantee|risk-free|\bsafe\b|protected|passive|creditworthy|fixed return|high return|background check/i);
    expect(words).not.toMatch(/FCA|authorised|approved by/i);
  });

  it("asks investors for proof of funds, identity and what they look for", () => {
    const items = INVESTOR_CHECKS.flatMap((g) => g.items as readonly string[]);
    for (const t of ["Proof of funds", "Photo identification", "Phone number", "Loan length", "Areas"]) expect(items).toContain(t);
  });
});
