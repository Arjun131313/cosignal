import { describe, expect, it } from "vitest";
import { orderReviews } from "./review-order";

const R = [
  { id: "a", rating: 5, date: "2026-01-01" },
  { id: "b", rating: 2, date: "2026-03-01" },
  { id: "c", rating: 5, date: "2026-06-01" },
];
const ids = (r: typeof R) => r.map((x) => x.id).join("");

describe("order of reviews", () => {
  it("starts with the newest, whatever its rating", () => expect(ids(orderReviews(R, "newest"))).toBe("cba"));
  it("puts the newest first among equal ratings", () => {
    expect(ids(orderReviews(R, "highest"))).toBe("cab");
    expect(ids(orderReviews(R, "lowest"))).toBe("bca");
  });
  it("keeps one rating when asked, and leaves the original alone", () => {
    expect(ids(orderReviews(R, "newest", 5))).toBe("ca");
    expect(ids(R)).toBe("abc");
  });
});
