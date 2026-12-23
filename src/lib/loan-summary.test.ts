import { describe, expect, it } from "vitest";
import type { MilestoneStateRow } from "./database.types";
import { loanNow } from "./loan-summary";

type P = "confirm" | "dispute" | null;
const step = (pos: number, operator: P, investor: P, status: MilestoneStateRow["status"] = "pending") => ({ pos, title: `Step ${pos}`, status, operator_position: operator, investor_position: investor });

describe("loanNow", () => {
  it("puts a step the other side confirmed before the next step in order", () => {
    const steps = [step(1, "confirm", "confirm", "both"), step(2, null, null), step(3, null, "confirm", "one_party")];
    expect(loanNow("active", steps, "operator")).toMatchObject({ kind: "key", pos: 3 });
    expect(loanNow("active", steps, "investor")).toMatchObject({ kind: "mine", pos: 2 });
  });
  it("says a dispute is still open, never that everything is done", () => {
    expect(loanNow("active", [step(1, "dispute", "confirm", "disputed")], "operator")).toMatchObject({ kind: "wait", note: "Disputed", pos: 1 });
  });
  it("says when the other side disputes a step I have not answered", () => {
    expect(loanNow("active", [step(1, null, "dispute", "disputed")], "operator").note).toBe("The other side disputes this step");
    expect(loanNow("active", [step(1, null, null, "delayed")], "operator").note).toBe("A delay has been reported on this step");
  });
  it("skips cancelled steps and knows when both have confirmed everything", () => {
    expect(loanNow("active", [step(1, "confirm", "confirm", "both"), step(2, null, null, "cancelled")], "investor")).toMatchObject({ kind: "none", note: "Every step you did not cancel is confirmed by both" });
  });
  it("waits for the other side to join", () => {
    expect(loanNow("invited", [step(1, null, null)], "operator").pos).toBeUndefined();
  });
});
