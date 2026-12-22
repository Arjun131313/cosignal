import { describe, expect, it } from "vitest";
import { dueDates, planLine, planNow, planOpen } from "./repayment-plan";

const line = (id: number, kind: "route" | "done" | "undone", value: string) => ({ id, kind, value, created_at: `2026-12-${String(id).padStart(2, "0")}T10:00:00Z` });
const ext = (was_due_on: string, new_due_on: string, answer: "accepted" | "refused" | "withdrawn" | null, day: string) => ({ was_due_on, new_due_on, answer, asked_at: day, answered_at: answer && day });

describe("repayment plan", () => {
  it("counts ticks from the latest route only, and an unticked step is not done", () => {
    expect(planNow([])).toBeNull();
    const lines = [line(1, "route", "refinance"), line(2, "done", "solicitor_instructed"), line(3, "route", "sale"), line(4, "done", "agent_instructed"), line(5, "done", "offer_accepted"), line(6, "undone", "offer_accepted")];
    const now = planNow([...lines].reverse())!;
    expect(now).toMatchObject({ route: "sale", done: 1, changed: 1 });
    expect(now.steps.filter((s) => s.doneAt).map((s) => s.step)).toEqual(["agent_instructed"]);
    expect(planLine(lines[5])).toBe("Offer accepted: tick taken off");
  });
  it("opens 90 days before the date and stays open when late", () => {
    expect(planOpen("2027-03-22", "2026-12-22")).toBe(true);
    expect(planOpen("2027-03-23", "2026-12-22")).toBe(false);
    expect(planOpen("2026-11-01", "2026-12-22")).toBe(true);
    expect(planOpen(null, "2026-12-22")).toBe(false);
  });
});

describe("more time", () => {
  it("keeps the first date however many extensions are accepted, and ignores refused ones", () => {
    const list = [ext("2027-06-01", "2027-07-01", "accepted", "2027-05-20"), ext("2027-03-01", "2027-06-01", "accepted", "2027-02-01"), ext("2027-07-01", "2027-12-01", "refused", "2027-06-20")];
    expect(dueDates("2027-03-01", list)).toEqual({ original: "2027-03-01", now: "2027-07-01", extended: true, waiting: false });
    expect(dueDates("2027-03-01", [ext("2027-03-01", "2027-06-01", null, "2027-02-01")])).toEqual({ original: "2027-03-01", now: "2027-03-01", extended: false, waiting: true });
  });
});
