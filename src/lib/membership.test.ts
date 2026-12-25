import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MyMembershipRow } from "./database.types";
import { changesOpen, pounds, whereItStands } from "./membership";
import { FOUNDING_PLACES, PLANS, TRIAL_DAYS } from "./pricing";

const NOW = Date.parse("2027-03-10T12:00:00Z");
const paid: MyMembershipRow = {
  billing_open: true, approved: true, founding_open: false, ref: "MEM-TEST2345", plan: "founding", monthly_pence: 4000, state: "active",
  trial_ends_at: "2027-02-10T00:00:00Z", paid_until: "2027-04-03T00:00:00Z", cancel_on: null, next_plan: null, ended_at: null, covered: true,
};

describe("membership", () => {
  it("says the same prices, places and trial as the database", () => {
    const sql = readFileSync("supabase/migrations/20261225000550_account_and_billing.sql", "utf8");
    for (const p of PLANS.filter((x) => x.monthlyPounds > 0)) expect(sql).toContain(`when '${p.id}' then ${p.monthlyPounds * 100}`);
    expect(sql).toContain(`founding_places_taken() < ${FOUNDING_PLACES}`);
    expect(sql).toContain(`then 0 else ${TRIAL_DAYS} end`);
  });
  it("explains each state in one sentence", () => {
    expect(whereItStands(paid)).toBe("You pay £40 a month before any VAT. Your next payment is due on 3 April 2027.");
    expect(whereItStands({ ...paid, cancel_on: paid.paid_until })).toContain("runs until 3 April 2027, and you will not be charged again");
    expect(whereItStands({ ...paid, state: "payment_failed" })).toContain("Put it right by 17 April 2027");
    expect(whereItStands({ ...paid, state: "payment_failed", covered: false })).toContain("so new investors cannot find you");
    expect(whereItStands({ ...paid, state: "trial" })).toContain("free trial runs until 10 February 2027");
    expect(whereItStands({ ...paid, ref: null })).toBe("You have no membership yet.");
  });
  it("offers only what the database would accept", () => {
    expect(changesOpen(paid, NOW)).toEqual(["switch", "cancel"]);
    expect(changesOpen({ ...paid, next_plan: "standard" }, NOW)).toEqual(["stay", "cancel"]);
    expect(changesOpen({ ...paid, state: "trial" }, NOW)).toEqual(["cancel"]);
    expect(changesOpen({ ...paid, cancel_on: paid.paid_until }, NOW)).toEqual(["keep"]);
    expect(changesOpen({ ...paid, cancel_on: "2027-03-01T00:00:00Z" }, NOW)).toEqual([]);
    expect(changesOpen({ ...paid, state: "ended" }, NOW)).toEqual([]);
  });
  it("writes money plainly", () => {
    expect(pounds(4000)).toBe("£40");
    expect(pounds(4850)).toBe("£48.50");
    expect(pounds(1234500)).toBe("£12,345");
  });
});
