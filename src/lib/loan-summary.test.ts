import { describe, expect, it } from "vitest";
import type { MilestoneStateRow } from "./database.types";
import { loanNow, stepGroups } from "./loan-summary";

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

describe("stepGroups", () => {
  it("puts every step in exactly one group, with trouble never among the done or later ones", () => {
    const steps = [
      step(1, "confirm", "confirm", "both"),
      step(2, "confirm", "dispute", "disputed"),
      step(3, "confirm", "confirm", "evidence"),
      step(4, "confirm", null, "one_party"),
      step(5, "confirm", null, "delayed"),
      step(6, null, null),
      step(7, null, null),
      step(8, null, null, "cancelled"),
    ];
    const g = stepGroups(steps, loanNow("active", steps, "operator"));
    expect(g.next?.pos).toBe(6);
    expect(g.trouble.map((s) => s.pos)).toEqual([2, 5]);
    expect(g.waiting.map((s) => s.pos)).toEqual([4]);
    expect(g.later.map((s) => s.pos)).toEqual([7]);
    expect(g.done.map((s) => s.pos)).toEqual([1, 3, 8]);
  });
  it("shows a dispute as trouble when nothing is left for the reader to do", () => {
    const steps = [step(1, "confirm", "dispute", "disputed")];
    const g = stepGroups(steps, loanNow("active", steps, "operator"));
    expect(g.next).toBeNull();
    expect(g.trouble).toHaveLength(1);
  });
});
