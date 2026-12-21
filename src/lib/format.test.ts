import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatMonth, formatPounds, humaniseStatus } from "./format";

describe("British formatting", () => {
  it("formats dates like 3 March 2027", () => {
    expect(formatDate("2027-03-03")).toBe("3 March 2027");
    expect(formatDate(null)).toBe("Not recorded");
  });
  it("formats date and time in UK time", () => {
    expect(formatDateTime("2027-07-03T13:05:00Z")).toBe("3 July 2027 at 14:05");
  });
  it("formats a month without the day", () => {
    expect(formatMonth("2027-06-01T00:00:00Z")).toBe("June 2027");
  });
  it("formats pounds", () => {
    expect(formatPounds(1250000)).toBe("£1,250,000");
  });
  it("humanises Companies House statuses", () => {
    expect(humaniseStatus("voluntary-arrangement")).toBe("Voluntary arrangement");
  });
});
