import { expect, it } from "vitest";
import type { MonthlyFacts } from "./database.types";
import { factLines, monthlyUpdateText, progressLine, standing } from "./monthly-update";

const facts: MonthlyFacts = { as_of: "2026-12-01", due_on: "2027-03-03", first_due_on: "2027-03-03", repaid: false, repaid_on: null, disputed: [], delayed: [], worst_delay: 0, steps: [], updates: 0, extensions: [] };
const text = (l: { text: string }[]) => l.map((x) => x.text).join("\n");

it("says so when nothing was recorded", () => {
  expect(text(factLines(facts))).toBe("No steps, requests for more time or progress updates were recorded that month");
  expect(standing(facts)).toEqual([{ text: "Due 3 March 2027", warn: false }]);
});

it("never leaves out a dispute, an overdue date, or a date that moved", () => {
  const bad = { ...facts, due_on: "2026-11-30", first_due_on: "2026-08-30", disputed: ["Works complete"], worst_delay: 3, extensions: [{ new_due_on: "2026-11-30", asked_at: "2026-11-02T10:00:00Z", answer: "accepted" as const }] };
  expect(text(standing(bad))).toBe("Overdue. It was due 30 November 2026. First due 30 August 2026\nIn dispute: Works complete\nAn earlier update said the work was 3 months late");
  expect(text(factLines(bad))).toContain("asked for more time, until 30 November 2026. The investor accepted on the record.");
  const copy = monthlyUpdateText({ title: "Mill Street", month: "2026-11-01", percent: 60, delay: 2, body: "Roof finished.", corrections: ["Not quite finished."], facts: bad }, "Brand");
  expect(copy).toContain("60% complete, 2 months late, the operator says");
  expect(copy).toContain("Correction: Not quite finished.");
  expect(copy).toContain("Overdue.");
  expect(copy).toContain("In dispute: Works complete");
});

it("has words for a loan with no agreed date, and for one repaid", () => {
  expect(text(standing({ ...facts, due_on: null, first_due_on: null }))).toMatch(/different terms/);
  expect(standing({ ...facts, repaid: true, repaid_on: "2027-04-02" })).toEqual([{ text: "Both sides confirmed repayment by 2 April 2027. First due 3 March 2027", warn: true }]);
  expect(progressLine(100, 0)).toBe("100% complete, on time, the operator says");
});
