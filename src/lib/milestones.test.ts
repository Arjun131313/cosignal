import { describe, expect, it } from "vitest";
import type { DealParty, MilestoneEventKind } from "./database.types";
import {
  STANDARD_MILESTONES,
  availableActions,
  currentTerms,
  describeTerms,
  isComplete,
  milestoneStatus,
  normaliseInviteCode,
  partyPosition,
  progress,
  termsDifferences,
} from "./milestones";

let nextId = 1;
const ev = (party: DealParty, kind: MilestoneEventKind) => ({ id: nextId++, party, kind });

describe("milestoneStatus (two keys)", () => {
  it("starts pending", () => {
    expect(milestoneStatus([])).toBe("pending");
  });
  it("needs both parties to confirm", () => {
    expect(milestoneStatus([ev("operator", "confirm")])).toBe("one_party");
    expect(milestoneStatus([ev("investor", "confirm")])).toBe("one_party");
    expect(milestoneStatus([ev("operator", "confirm"), ev("investor", "confirm")])).toBe("both");
  });
  it("shows evidence once both confirmed and evidence is described", () => {
    expect(milestoneStatus([ev("operator", "evidence"), ev("operator", "confirm")])).toBe("one_party");
    expect(milestoneStatus([ev("operator", "evidence"), ev("operator", "confirm"), ev("investor", "confirm")])).toBe("evidence");
  });
  it("shows a conflict as disputed, even after both confirmed", () => {
    expect(milestoneStatus([ev("operator", "confirm"), ev("investor", "dispute")])).toBe("disputed");
    expect(milestoneStatus([ev("operator", "confirm"), ev("investor", "confirm"), ev("investor", "dispute")])).toBe("disputed");
  });
  it("lets a party withdraw their dispute by confirming again", () => {
    expect(milestoneStatus([ev("operator", "confirm"), ev("investor", "dispute"), ev("investor", "confirm")])).toBe("both");
    expect(partyPosition([ev("investor", "dispute"), ev("investor", "confirm")], "investor")).toBe("confirm");
  });
  it("shows delays until both confirm", () => {
    expect(milestoneStatus([ev("operator", "delay")])).toBe("delayed");
    expect(milestoneStatus([ev("operator", "delay"), ev("operator", "confirm")])).toBe("delayed");
    expect(milestoneStatus([ev("operator", "delay"), ev("operator", "confirm"), ev("investor", "confirm")])).toBe("both");
  });
  it("cancels only when both sides cancel", () => {
    expect(milestoneStatus([ev("operator", "cancel")])).toBe("pending");
    expect(milestoneStatus([ev("operator", "cancel"), ev("investor", "cancel")])).toBe("cancelled");
  });
  it("uses event order, not array order", () => {
    expect(milestoneStatus([{ id: 20, party: "investor", kind: "confirm" }, { id: 10, party: "investor", kind: "dispute" }, { id: 5, party: "operator", kind: "confirm" }])).toBe("both");
  });
});

describe("availableActions", () => {
  it("offers confirm and dispute on a fresh milestone", () => {
    expect(availableActions([], "operator").map((a) => a.kind)).toEqual(["confirm", "dispute", "delay", "evidence", "cancel"]);
  });
  it("does not offer confirming twice, nor cancelling a completed milestone", () => {
    const done = [ev("operator", "confirm"), ev("investor", "confirm")];
    expect(availableActions(done, "operator").map((a) => a.kind)).toEqual(["dispute", "evidence"]);
  });
  it("offers nothing once cancelled", () => {
    expect(availableActions([ev("operator", "cancel"), ev("investor", "cancel")], "investor")).toEqual([]);
  });
  it("requires a note for everything except confirming", () => {
    for (const a of availableActions([], "investor")) expect(a.needsNote).toBe(a.kind !== "confirm");
  });
});

describe("terms", () => {
  const t = (id: number, party: DealParty, amount_pounds: number, rate_pct = 9.5) => ({ id, party, amount_pounds, rate_pct, term_months: 12, start_on: "2027-03-03" });
  it("uses each side's latest record", () => {
    expect(currentTerms([t(1, "investor", 20000), t(3, "investor", 25000), t(2, "operator", 25000)]).investor?.amount_pounds).toBe(25000);
  });
  it("reports differences only when both sides have recorded terms", () => {
    expect(termsDifferences([t(1, "operator", 25000)])).toBeNull();
    expect(termsDifferences([t(1, "operator", 25000), t(2, "investor", 20000, 10)])).toEqual(["amount", "interest rate"]);
    expect(termsDifferences([t(1, "operator", 25000), t(2, "investor", 25000)])).toEqual([]);
  });
  it("treats rates from the database (strings) as numbers", () => {
    expect(termsDifferences([t(1, "operator", 1, "9.50" as unknown as number), t(2, "investor", 1, 9.5)])).toEqual([]);
  });
  it("describes terms in plain English", () => {
    expect(describeTerms({ amount_pounds: 25000, rate_pct: 9.5, term_months: 12 })).toBe("£25,000 over 12 months, interest agreed at 9.5% a year");
    expect(describeTerms({ amount_pounds: 1000, rate_pct: 0, term_months: 1 })).toBe("£1,000 over 1 month, interest agreed at 0% a year");
  });
});

describe("progress and helpers", () => {
  it("ignores cancelled milestones and counts disputes and delays", () => {
    expect(progress(["both", "evidence", "disputed", "delayed", "cancelled", "pending"])).toEqual({ complete: 2, total: 5, disputed: 1, delayed: 1 });
    expect(isComplete("one_party")).toBe(false);
  });
  it("has ten standard milestones matching the database list", () => {
    expect(STANDARD_MILESTONES).toHaveLength(10);
    expect(STANDARD_MILESTONES[4]).toBe("Funds transferred independently");
  });
  it("normalises invite codes", () => {
    expect(normaliseInviteCode("1a2b 3c4d 5e6f 7a8b")).toBe("1A2B-3C4D-5E6F-7A8B");
    expect(normaliseInviteCode("abc")).toBe("ABC");
  });
});
