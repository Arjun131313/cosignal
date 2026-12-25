import { describe, expect, it } from "vitest";
import type { FoundListingRow } from "./database.types";
import { OPERATOR_ROWS, recordLine, describeSearch, explainFit, freshness, readSearch, searchChips, searchHref, searchPairs, storedFilters } from "./discover";

const l = { fit: "partial", met: ["regions", "months"], unmet: ["strategies", "borrowing"], region: "East Midlands", strategy: "BRRR", property_type: "Flats", duration_months: 12, smallest_loan: 10_000, funding_sought: 150_001, security: "First legal charge", existing_borrowing: 0, finished_value: 200_000, operator_projects: 1 } as unknown as FoundListingRow;

describe("finding projects", () => {
  it("reads the address bar and writes the same one back", () => {
    const s = readSearch({ q: " mill ", regions: ["Wales", "Atlantis"], strategies: "HMO,BRRR", months_max: "18", smallest_max: "£25,000", sort: "match", page: "3", matching: "1" });
    expect(s).toEqual({ filters: { q: "mill", regions: ["Wales"], strategies: ["HMO", "BRRR"], months_max: 18, smallest_max: 25000, matching: true }, sort: "match", page: 3, compare: [] });
    const again = new URLSearchParams(searchHref(s).split("?")[1]);
    expect(readSearch(Object.fromEntries([...new Set(again.keys())].map((k) => [k, again.getAll(k)])))).toEqual(s);
  });

  it("ignores nonsense instead of guessing", () => {
    expect(readSearch({ months_max: "-4", funding_min: "lots", sort: "best", page: "0", compare: "x,y" })).toEqual({ filters: {}, sort: "newest", page: 1, compare: [] });
  });

  it("a chip takes away one filter and nothing else", () => {
    const f = readSearch({ regions: "Wales,Scotland", months_min: "6" }).filters;
    const chip = searchChips(f).find((c) => c.label === "Wales")!;
    expect(chip.without).toEqual({ regions: ["Scotland"], months_min: 6 });
    expect(describeSearch(f)).toBe("Wales, Scotland, 6 months or longer");
    expect(describeSearch({})).toBe("Every project");
  });

  it("a stored search comes back exactly, commas and all", () => {
    const f = { q: "mill, Leeds", regions: ["Yorkshire and the Humber"], months_min: 6, saved: true as const };
    expect(storedFilters(f)).toEqual(f);
    expect(searchPairs({ filters: f })).toContainEqual(["regions", "Yorkshire and the Humber"]);
  });

  it("says why something is shown and what does not fit, and gives no opinion", () => {
    const e = explainFit(l);
    expect(e).toEqual({ label: "Fits some of what you asked for", why: "It is in East Midlands and the loan is 12 months.", gaps: ["The strategy is BRRR, which you did not choose.", "Borrowing is 76% of the finished value, over your limit."] });
    expect(JSON.stringify(e)).not.toMatch(/good|best|recommend|safe|score/i);
    expect(explainFit({ ...l, fit: "none" }).label).toBe("");
  });

  it("tells a new project from one that changed", () => {
    const now = Date.parse("2027-03-31T12:00:00Z");
    expect(freshness({ first_published_at: "2027-03-25T12:00:00Z", published_at: "2027-03-25T12:00:00Z" }, now)).toBe("New");
    expect(freshness({ first_published_at: "2027-01-25T12:00:00Z", published_at: "2027-03-25T12:00:00Z" }, now)).toBe("Published again");
    expect(freshness({ first_published_at: "2027-01-25T12:00:00Z", published_at: "2027-01-25T12:00:00Z" }, now)).toBeNull();
  });
});

describe("an operator's record in one line", () => {
  const none = { id: "a", loans: 0, confirmed: 0, on_time: 0, late: 0, overdue: 0, disputed: 0, delays: 0, past_loans: 0, past_not_repaid: 0, past_late: 0, past_waiting: 0, settled: 0, reviews: 0, rating: null };
  it("says when nothing is recorded, and never leaves a problem out", () => {
    expect(recordLine(none)).toBe("No loans recorded yet.");
    expect(recordLine({ ...none, loans: 1, confirmed: 1, on_time: 1 })).toBe("1 loan recorded, 1 confirmed by both, 1 repaid on time.");
    expect(recordLine({ ...none, loans: 6, confirmed: 4, on_time: 1, late: 1, overdue: 2, disputed: 1, delays: 3, past_loans: 3, past_not_repaid: 1, past_waiting: 1, settled: 1 })).toBe(
      "6 loans recorded, 4 confirmed by both, 1 repaid on time, 1 repaid late, 2 past the due date, repayment not confirmed, 1 disputed now, 1 disputed and later settled, 3 with a delay reported. 3 past loans written down afterwards, 1 not repaid in full, 1 waiting for the lender's answer.",
    );
  });
  it("always says what a count is out of", () => {
    const o = { operator: { id: "a", full_name: "A", location: null, company_name: null, regions: [], strategies: [], open_projects: 0, past_projects: 0, saved_id: null, total: 1 }, record: { ...none, loans: 4, confirmed: 2, on_time: 1, late: 1 } };
    const cell = (label: string, x = o) => OPERATOR_ROWS.find(([l]) => l === label)![1](x);
    expect(cell("Repaid on time, confirmed by both")).toBe("1 of 2 confirmed");
    expect(cell("Repaid late")).toBe("1 of 4");
    expect(cell("Repaid late", { ...o, record: none })).toBe("No loans");
  });
});
