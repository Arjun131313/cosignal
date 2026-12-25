import { describe, expect, it } from "vitest";
import { DEMO_PREFERENCES, INVESTOR_LOANS, OPERATOR_REPAYMENTS, operatorBySlug } from "@/lib/marketplace";
import { CONCENTRATED, DEFAULT_CHOICES, EXPOSURE_VIEWS, NO_EDITS, arrange, contacts, exposure, investorNotices, moveStage, prepProblem, quarter, repaymentDays, weekStart, type ExposureView } from "./follow-up";

describe("getting ready to repay", () => {
  it("shows £230,000 of £490,000 falling due on 31 March 2027", () => {
    const [first, ...rest] = repaymentDays();
    expect([first.due, first.total, first.loans.length, first.daysLeft]).toEqual(["2027-03-31", 230_000, 2, 104]);
    expect(first.share).toBeCloseTo(230 / 490, 10);
    expect(first.share).toBeGreaterThan(CONCENTRATED);
    expect([first, ...rest].reduce((s, d) => s + d.total, 0)).toBe(operatorBySlug("fernhollow")!.outstanding);
    expect(rest.map((d) => [d.due, d.total])).toEqual([["2027-06-30", 110_000], ["2027-07-30", 150_000]]);
  });

  it("dates every reminder and drops the ones already past", () => {
    expect(repaymentDays()[0].reminders).toEqual([
      { days: 90, on: "2026-12-31" },
      { days: 60, on: "2027-01-30" },
      { days: 30, on: "2027-03-01" },
      { days: 14, on: "2027-03-17" },
      { days: 7, on: "2027-03-24" },
    ]);
    expect(repaymentDays(OPERATOR_REPAYMENTS, "2027-03-10")[0].reminders.map((r) => r.days)).toEqual([14, 7]);
  });

  it("does not let the exit be ticked off without saying what is held", () => {
    expect(prepProblem("exit", { who: "Hannah", note: "", done: true })).toContain("evidence");
    expect(prepProblem("tell", { who: "", note: "", done: true })).toContain("responsible");
    expect(prepProblem("exit", { who: "", note: "", done: false })).toBeNull();
    expect(prepProblem("exit", { who: "Hannah", note: "Refinance offer dated 10 December.", done: true })).toBeNull();
  });
});

describe("investor conversations", () => {
  it("lists each investor once, by label only", () => {
    const all = contacts({});
    expect(new Set(all.map((c) => c.ref)).size).toBe(all.length);
    for (const c of all) expect(c.name).toMatch(/^(Investor|Lender) [A-Z0-9-]+$/);
  });
  it("keeps every move", () => {
    const e = moveStage(moveStage(NO_EDITS, "Talking", "2026-12-17"), "Paused", "2026-12-18");
    expect(e.moves.map((m) => m.to)).toEqual(["Talking", "Paused"]);
    expect(contacts({ "INV-1D6": e }).find((c) => c.ref === "INV-1D6")!.stage).toBe("Paused");
    expect(NO_EDITS.moves).toEqual([]);
  });
});

describe("where an investor's money is", () => {
  it("adds up to the live loans every way it is split", () => {
    const live = INVESTOR_LOANS.filter((l) => l.status !== "Repaid").reduce((s, l) => s + l.capital, 0);
    expect(live).toBe(95_000);
    for (const v of Object.keys(EXPOSURE_VIEWS) as ExposureView[]) {
      expect(exposure(v).reduce((s, x) => s + x.amount, 0), v).toBe(live);
      expect(exposure(v).reduce((s, x) => s + x.share, 0), v).toBeCloseTo(1, 10);
    }
    expect(exposure("operator")[0]).toMatchObject({ name: "Fernhollow Homes Ltd", amount: 40_000, loans: 1 });
    expect(exposure("due").map((x) => x.name)).toEqual(["January to March 2027", "April to June 2027", "July to September 2027"]);
    expect(quarter("2027-12-31")).toBe("October to December 2027");
  });
});

describe("notices", () => {
  const all = investorNotices(DEMO_PREFERENCES);
  it("has one entry per event, newest first, and gives the gap on a near miss", () => {
    expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
    expect(all.map((n) => n.date)).toEqual([...all.map((n) => n.date)].sort().reverse());
    expect(all.filter((n) => n.kind === "repayment").map((n) => n.id)).toEqual(["due-L-1031"]);
  });
  it("groups and hides by choice, but never loses a repayment or a step", () => {
    const off = arrange(all, { repayment: "off", step: "off", message: "off", update: "off", match: "off" });
    expect(new Set(off.flatMap((g) => g.items.map((i) => i.kind)))).toEqual(new Set(["repayment", "step"]));
    const weekly = arrange(all, { repayment: "weekly", step: "weekly", message: "weekly", update: "weekly", match: "weekly" });
    expect(weekly.flatMap((g) => g.items)).toHaveLength(all.length);
    expect(weekly.length).toBe(new Set(all.map((n) => weekStart(n.date))).size);
    expect(arrange(all, DEFAULT_CHOICES).flatMap((g) => g.items)).toHaveLength(all.length);
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
  });
});
