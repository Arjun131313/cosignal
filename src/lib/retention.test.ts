import { expect, it } from "vitest";
import { describePeriod } from "./retention";

it("says periods in words, and never guesses one", () => {
  expect(describePeriod("6 years")).toBe("6 years");
  expect(describePeriod("1 year")).toBe("1 year");
  expect(describePeriod("6 mons")).toBe("6 months");
  expect(describePeriod("1 mon")).toBe("1 month");
  expect(describePeriod(null)).toBe("Not decided");
});
