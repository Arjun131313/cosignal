import { describe, expect, it } from "vitest";
import { checkCode, recordCode, validUntil } from "./dated-record";
import { CHALLENGE_GROUNDS, EMPTY_DASH, challengeReview } from "./dashboards";
import { REPORT_MONTHS, investorReport } from "./investor-report";
import { OPERATORS, averageRating, operatorBySlug } from "./marketplace";
import { pointAverages } from "./review-points";

describe("review points", () => {
  it("averages each point by hand-checked figures, and only from three reviews", () => {
    const fh = operatorBySlug("fernhollow")!;
    const p = pointAverages(fh.reviews)!;
    expect(p[0]).toEqual({ label: "Communication", average: 4.2, lowest: 2 }); // 5 5 4 5 2
    expect(p[5]).toEqual({ label: "Repaid on time", average: 4, lowest: 2 }); // 5 3 2 5 5
    expect(pointAverages(fh.reviews.slice(0, 2))).toBeNull();
  });
  it("gives every made-up review a full set of points near its star rating", () => {
    for (const o of OPERATORS) for (const r of o.reviews) {
      expect(r.points, r.id).toHaveLength(6);
      expect(Math.abs(r.points!.reduce((a, b) => a + b, 0) / 6 - r.rating), r.id).toBeLessThan(0.6);
    }
    expect(averageRating(operatorBySlug("fernhollow")!)).toBeCloseTo(4.2);
  });
});

describe("challenging a review", () => {
  it("needs a ground and evidence, happens once, and leaves the review alone", () => {
    expect(challengeReview(EMPTY_DASH, "fh3", "I do not like it", "The dates on this are wrong, see the ledger.", "2026-12-24")).toBe(EMPTY_DASH);
    const s = challengeReview(EMPTY_DASH, "fh3", CHALLENGE_GROUNDS[1], "The dates on this are wrong, see the ledger.", "2026-12-24");
    expect(s.challenges.fh3.ground).toBe(CHALLENGE_GROUNDS[1]);
    expect(challengeReview(s, "fh3", CHALLENGE_GROUNDS[0], "Another reason that is long enough.", "2026-12-25")).toBe(s);
  });
});

describe("investor monthly report", () => {
  it("adds up December by hand: three live loans, £95,000, one due within 90 days", () => {
    const r = investorReport("2026-12")!;
    expect(r).toMatchObject({ finished: false, asAt: "2026-12-17", lent: 95_000, newlyLent: 0, repaid: 0 });
    expect(r.dueSoon.map((l) => l.id)).toEqual(["L-1031"]);
    expect(r.waiting).toContainEqual({ loan: "L-1042", step: "Works started" });
  });
  it("shows what was new in August, and leaves out what cannot be known for a past month", () => {
    const r = investorReport("2026-08")!;
    expect(r).toMatchObject({ finished: true, asAt: "2026-08-31", lent: 95_000, newlyLent: 40_000, waiting: null, dueSoon: [] });
    expect(investorReport("2026-13")).toBeNull();
    for (const m of REPORT_MONTHS) expect(investorReport(m)).not.toBeNull();
  });
});

describe("a dated track record", () => {
  const o = operatorBySlug("fernhollow")!;
  it("matches until it expires, and stops matching when any figure changes", () => {
    const code = recordCode(o, "2026-12-17");
    expect(validUntil("2026-12-17")).toBe("2027-03-17");
    expect(checkCode(o, ` ${code.toLowerCase()} `, "2026-12-17")).toBe("current");
    expect(checkCode(o, code, "2027-03-17")).toBe("current");
    expect(checkCode(o, code, "2027-03-18")).toBe("out_of_date");
    expect(checkCode({ ...o, lateRepayments: o.lateRepayments + 1 }, code, "2026-12-17")).toBe("changed");
    expect(checkCode(o, code.replace("20261217", "20261216"), "2026-12-17")).toBe("changed");
    expect(checkCode(o, "hello", "2026-12-17")).toBe("unreadable");
  });
});
