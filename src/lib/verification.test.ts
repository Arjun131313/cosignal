import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ApplicationStatus } from "./database.types";
import { describeNotification } from "./listings";
import { CHECKS, GAPS, ROLE_CHECKS, STATUSES, applicationActions, checkSummary, eventLabel, needsStaff } from "./verification";

const sql = readFileSync("supabase/migrations/20261225000500_member_approval.sql", "utf8");
const now = new Date("2027-03-03T12:00:00Z");
const act = (status: ApplicationStatus, over = {}) => applicationActions({ status, gaps: [], renewal_at: null, ends_at: null, reason: null, ...over }, now);

describe("checks", () => {
  it("lists the same checks as the database, in the same order", () => {
    for (const role of ["investor", "operator"] as const) {
      const inDb = [...sql.matchAll(new RegExp(`\\('${role}', '([a-z_]+)', \\d+, `, "g"))].map((m) => m[1]);
      expect(ROLE_CHECKS[role]).toEqual(inDb);
    }
  });
  it("says what each check does not show, and never calls one a credit check or a guarantee", () => {
    for (const c of Object.values(CHECKS)) {
      expect(c.limit.length).toBeGreaterThan(20);
      expect(`${c.label} ${c.why}`).not.toMatch(/credit|guarantee|audit/i);
    }
  });
  it("proof of funds is always needed from an investor", () => expect(ROLE_CHECKS.investor).toContain("proof_of_funds"));
  it("says when a check was done and when it stops counting", () => {
    const c = { state: "passed" as const, method: "video_call" as const, checked_at: "2027-01-02T10:00:00Z", expires_at: "2027-07-02T10:00:00Z" };
    expect(checkSummary(c)).toBe("Checked on a video call on 2 January 2027. Counts until 2 July 2027.");
    expect(checkSummary({ ...c, state: "expired" })).toContain("It ran out on 2 July 2027.");
    expect(checkSummary({ ...c, state: "needed", checked_at: null })).toBe("Not done yet");
  });
});

describe("applications", () => {
  it("has words for every state, gap and event the database can send", () => {
    const states = sql.match(/check \(state in\s+\(([^)]+)\)/)![1].match(/[a-z_]+/g)!;
    for (const s of states) expect(STATUSES[s as ApplicationStatus], s).toBeDefined();
    for (const g of [...sql.matchAll(/then '([a-z]+)' end,?\n/g)].map((m) => m[1])) expect(GAPS[g], g).toBeDefined();
    for (const k of [...sql.matchAll(/notify_member\([^,]+, '([a-z_]+)'|tell := '([a-z_]+)'/g)].map((m) => m[1] ?? m[2])) expect(describeNotification(k, null).href, k).toBe("/app/verification");
    for (const k of ["submitted", "answered", "withdrawn", "appealed", "asked", "check_passed", "check_not_passed", "check_needed_again", "refused", "restricted", "you_were_approved"]) expect(eventLabel(k)).not.toBe(k.replace(/_/g, " "));
  });
  it("turns the words round for staff", () => {
    expect(eventLabel("submitted", true)).toBe("Member sent their application");
    expect(eventLabel("asked", true)).toBe("Asked the member for something");
    expect(eventLabel("refused", true)).toBe("Staff did not approve it");
  });
  it("offers only what the database would accept", () => {
    expect(act("not_started")).toMatchObject({ send: true, reply: false, appeal: false, withdraw: false });
    expect(act("not_started", { gaps: ["details"] }).send).toBe(false);
    expect(act("evidence_requested")).toMatchObject({ reply: true, withdraw: true });
    expect(act("unsuccessful")).toMatchObject({ appeal: true, send: false });
    expect(act("restricted").appeal).toBe(false);
    expect(act("restricted", { reason: "Made up" }).appeal).toBe(true);
    expect(act("approved", { ends_at: "2028-01-01T00:00:00Z" })).toEqual({ send: false, renew: false, reply: false, appeal: false, withdraw: false });
    expect(act("approved", { ends_at: "2027-04-20T00:00:00Z" }).renew).toBe(true);
    expect(act("expired").renew).toBe(true);
    expect(act("expired", { renewal_at: "2027-03-01T00:00:00Z" }).renew).toBe(false);
  });
  it("puts work for staff apart from work for the member", () => {
    expect(needsStaff({ status: "submitted", renewal_at: null })).toBe(true);
    expect(needsStaff({ status: "evidence_requested", renewal_at: null })).toBe(false);
    expect(needsStaff({ status: "expired", renewal_at: "2027-03-01" })).toBe(true);
  });
});
