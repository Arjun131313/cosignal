import { describe, expect, it } from "vitest";
import {
  SEEDED_CASES,
  START_ADMIN,
  accountRecord,
  caseClosed,
  confirmSuspension,
  decide,
  liveCases,
  proposeSuspension,
  queueStats,
  reinstate,
  secondReviewProblem,
  type AdminState,
} from ".";

const T = "2026-12-19";
const byId = (id: string) => SEEDED_CASES.find((c) => c.id === id)!;
const as = (s: AdminState, staff: AdminState["staff"]): AdminState => ({ ...s, staff });

describe("staff decisions", () => {
  it("need a reason, are logged, and close the case for good", () => {
    const c = byId("INT-031");
    expect(decide(START_ADMIN, c, "cleared", "ok", T)).toBe(START_ADMIN);
    const s = decide(START_ADMIN, c, "cleared", "Dates checked against the charge register.", T);
    expect(caseClosed(s, c)).toBe(true);
    expect(s.audit).toHaveLength(1);
    expect(s.audit[0]).toMatchObject({ by: "Reviewer A", target: "INT-031", action: "Clear the flag" });
    expect(decide(s, c, "upheld", "Changing my mind after closing.", T)).toBe(s);
  });

  it("a staff note keeps a dispute open; only an agreed resolution closes it", () => {
    const c = byId("DSP-077");
    let s = decide(START_ADMIN, c, "noted", "Asked both sides for dated photos.", T);
    expect(caseClosed(s, c)).toBe(false);
    s = decide(s, c, "resolved", "Both sides agree snagging finished 12 December.", T);
    expect(caseClosed(s, c)).toBe(true);
  });

  it("a complaint is acknowledged once, then closed with a response", () => {
    const c = byId("CMP-012");
    let s = decide(START_ADMIN, c, "acknowledged", "Acknowledged within one working day.", T);
    expect(decide(s, c, "acknowledged", "Acknowledged a second time.", T)).toBe(s);
    s = decide(s, c, "closed", "Operator reminded of the monthly update rule.", T);
    expect(caseClosed(s, c)).toBe(true);
  });

  it("never uses the word fraud in any case", () => {
    for (const c of SEEDED_CASES) expect(`${c.subject} ${c.summary} ${c.evidence.join(" ")}`.toLowerCase()).not.toContain("fraud");
  });
});

describe("suspensions need two different staff members", () => {
  it("the proposer cannot confirm their own proposal", () => {
    let s = proposeSuspension(START_ADMIN, "ACC-OP-11", "Nine weeks without an update after two reminders.", T);
    expect(accountRecord(s, "ACC-OP-11").state).toBe("proposed");
    expect(secondReviewProblem(s, "ACC-OP-11")).toMatch(/second staff member/);
    expect(confirmSuspension(s, "ACC-OP-11", T)).toBe(s);
    s = confirmSuspension(as(s, "Reviewer B"), "ACC-OP-11", T);
    expect(accountRecord(s, "ACC-OP-11").state).toBe("suspended");
    s = reinstate(s, "ACC-OP-11", "Updates now posted and agreed with the investor.", T);
    expect(accountRecord(s, "ACC-OP-11").state).toBe("active");
    expect(s.audit.map((a) => a.action)).toEqual(["Proposed a suspension", "Confirmed the suspension (second reviewer)", "Reinstated the account"]);
  });
});

describe("queue analytics and live cases", () => {
  it("counts open cases and brings in disputes from the dashboards", () => {
    const live = liveCases({ disputes: [{ loanId: "L-1042", label: "Works started", reason: "No builders on site.", at: "2026-12-18" }], listings: [] });
    const cases = [...SEEDED_CASES, ...live];
    const before = queueStats(START_ADMIN, cases, T);
    expect(before.open).toBe(SEEDED_CASES.length + 1);
    expect(before.unacknowledged).toBe(2);
    const s = decide(START_ADMIN, byId("LST-204"), "approved", "Figures and wording checked.", T);
    expect(queueStats(s, cases, T).open).toBe(before.open - 1);
    expect(before.oldest).toBe(14);
  });
});
