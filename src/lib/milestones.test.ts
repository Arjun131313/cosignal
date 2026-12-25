import { describe, expect, it } from "vitest";
import type { DealParty, MilestoneEventKind, MilestoneStatus } from "./database.types";
import {
  STANDARD_MILESTONES,
  availableActions,
  currentTerms,
  describeTerms,
  isComplete,
  milestoneStatus,
  normaliseInviteCode,
  outOfOrderWarning,
  repaymentProblem,
  repaymentUnsupported,
  partyPosition,
  progress,
  statesByDeal,
  openQuestion,
  termsChanges,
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

describe("answers to the other side's confirmation", () => {
  const kinds = (events: ReturnType<typeof ev>[]) => availableActions(events, "investor").map((a) => a.kind);
  it("offers them only while the other side's confirmation waits for me", () => {
    const c = ev("operator", "confirm");
    expect(kinds([c])).toEqual(expect.arrayContaining(["seen", "more_evidence"]));
    expect(kinds([c, ev("investor", "confirm")])).not.toContain("seen");
    expect(availableActions([c], "operator").map((a) => a.kind)).not.toContain("more_evidence");
  });
  it("asks again only after the other side adds something", () => {
    const events = [ev("operator", "confirm"), ev("investor", "more_evidence")];
    expect(kinds(events)).not.toContain("more_evidence");
    expect(openQuestion(events)).toBe(events[1]);
    events.push(ev("operator", "evidence"));
    expect(kinds(events)).toContain("more_evidence");
    expect(openQuestion(events)).toBeNull();
  });
  it("never counts as a key", () => expect(milestoneStatus([ev("operator", "confirm"), ev("investor", "seen")])).toBe("one_party"));
});

describe("termsChanges", () => {
  const t = (id: number, party: DealParty, more: object) => ({ id, party, amount_pounds: 25_000, rate_pct: 9.5, term_months: 12, start_on: "2027-03-03", created_at: "", reason: null, ...more });
  it("says what it was, what it is and the difference, newest first", () => {
    const [last, first, ...rest] = termsChanges([t(1, "operator", {}), t(2, "investor", {}), t(3, "operator", { amount_pounds: 20_000, reason: "Typed wrong" }), t(4, "operator", { amount_pounds: 20_000, term_months: 13, start_on: "2027-03-04", rate_pct: 9.6 })]);
    expect(rest).toEqual([]);
    expect(first).toMatchObject({ party: "operator", reason: "Typed wrong", changes: [{ what: "Amount", from: "£25,000", to: "£20,000", difference: "down £5,000" }] });
    expect(last.changes.map((c) => c.difference)).toEqual(["up 0.1 percentage points", "up 1 month", "1 day later"]);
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

describe("steps across loans", () => {
  const step = (pos: number, mine: string | null, status = "pending", deal_id = "a") => ({ id: `${deal_id}${pos}`, deal_id, pos, title: `Step ${pos}`, status, operator_position: mine, investor_position: null }) as never;

  it("groups one list by loan and keeps a loan with no rows", () => {
    const m = statesByDeal([{ id: "a" }, { id: "b" }], [step(1, null), step(2, null), step(1, null, "pending", "gone")]);
    expect(m.get("a")).toHaveLength(2);
    expect(m.get("b")).toEqual([]);
    expect(m.has("gone")).toBe(false);
  });

  it("warns only about my own earlier steps that are still open", () => {
    expect(outOfOrderWarning([step(1, "confirm"), step(2, null, "cancelled"), step(3, null)], 3, "operator")).toBeNull();
    expect(outOfOrderWarning([step(1, "confirm"), step(2, null), step(3, null)], 3, "operator")).toContain("step 2, “Step 2”");
    expect(outOfOrderWarning([step(1, null), step(2, "dispute"), step(3, null), step(4, null)], 4, "operator")).toContain("steps 1, 2 and 3.");
    expect(outOfOrderWarning([step(1, "confirm"), step(2, null)], 2, "investor")).toContain("step 1,");
  });
});

describe("money steps keep their order", () => {
  const steps = (funds: MilestoneStatus, repaid: MilestoneStatus = "pending", titles = ["Funds transferred independently", "Capital and interest repaid"]) => [
    { pos: 5, title: titles[0], status: funds },
    { pos: 6, title: "Property project started", status: "pending" as MilestoneStatus },
    { pos: 9, title: titles[1], status: repaid },
  ];

  it("stops a repayment being confirmed before both sides confirm the transfer", () => {
    for (const s of ["pending", "one_party", "disputed", "delayed", "cancelled"] as const) expect(repaymentProblem(steps(s), 9, [], "investor"), s).toContain("step 5");
    expect(repaymentProblem(steps("both"), 9, [], "investor")).toBeNull();
    expect(repaymentProblem(steps("evidence"), 9, [], "operator")).toBeNull();
  });

  it("does the same for the demonstration's step names", () => {
    expect(repaymentProblem(steps("one_party", "pending", ["Funds sent independently", "Capital repaid"]), 9, [], "investor")).toContain("Funds sent independently");
  });

  it("does not hold a repayment up for unfinished building steps, or touch other steps", () => {
    expect(repaymentProblem(steps("both"), 9, [], "operator")).toBeNull();
    expect(repaymentProblem(steps("pending"), 6, [], "operator")).toBeNull();
  });

  it("lets a side confirm once it has described its own evidence, but never the other side's", () => {
    const mine = [ev("investor", "evidence")];
    expect(repaymentProblem(steps("pending"), 9, mine, "investor")).toBeNull();
    expect(repaymentProblem(steps("pending"), 9, mine, "operator")).not.toBeNull();
  });

  it("never counts a repayment with no confirmed transfer", () => {
    expect(repaymentUnsupported(steps("one_party", "evidence"))).toBe(true);
    expect(repaymentUnsupported(steps("disputed", "both"))).toBe(true);
    expect(repaymentUnsupported(steps("both", "both"))).toBe(false);
    expect(repaymentUnsupported(steps("pending", "one_party"))).toBe(false);
  });
});
