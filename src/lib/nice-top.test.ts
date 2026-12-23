import { expect, it } from "vitest";
import { niceTop } from "./nice-top";

it("rounds the top of a chart up to a round number", () => {
  expect([26_000, 95_000, 100_000, 410_000, 1_250_000].map(niceTop)).toEqual([40_000, 100_000, 100_000, 500_000, 2_000_000]);
  expect(niceTop(0)).toBe(1000);
});
