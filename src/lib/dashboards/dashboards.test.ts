import { describe, expect, it } from "vitest";
import { INVESTOR_LOANS } from "@/lib/marketplace";
import {
  EMPTY_DASH,
  answerEnquiry,
  awaitingInvestor,
  confirmMilestone,
  correctUpdate,
  disputeMilestone,
  latestPercent,
  milestonesFor,
  postUpdate,
  queryUpdate,
  replyToReview,
  reviewableLoans,
  updateProblem,
  updatesFor,
  writeReview,
} from ".";

const T = "2026-12-19";
const sneinton = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;

describe("two-key milestones on the dashboards", () => {
  it("confirming the milestone the operator confirmed makes it confirmed by both", () => {
    const waiting = awaitingInvestor(sneinton, EMPTY_DASH)!;
    expect(waiting.label).toBe("Works started");
    const s = confirmMilestone(EMPTY_DASH, sneinton, waiting.label, T);
    const m = milestonesFor(sneinton, s).find((x) => x.label === "Works started")!;
    expect(m.op && m.inv).toBe(true);
    expect(awaitingInvestor(sneinton, s)).toBeUndefined();
  });

  it("cannot confirm a step the operator has not confirmed", () => {
    expect(confirmMilestone(EMPTY_DASH, sneinton, "Works complete", T)).toBe(EMPTY_DASH);
  });

  it("a dispute needs a reason and is permanent", () => {
    expect(disputeMilestone(EMPTY_DASH, sneinton, "Works started", "no", T)).toBe(EMPTY_DASH);
    const s = disputeMilestone(EMPTY_DASH, sneinton, "Works started", "No builder on site at my visit.", T);
    expect(milestonesFor(sneinton, s).find((x) => x.label === "Works started")!.disputed).toBe(true);
    // Neither a later confirmation nor a second dispute changes it.
    expect(confirmMilestone(s, sneinton, "Works started", T)).toBe(s);
    expect(disputeMilestone(s, sneinton, "Works started", "Changed my mind entirely", T)).toBe(s);
  });
});

describe("construction updates", () => {
  const input = { developmentSlug: "sneinton-seven-bed-hmo", percent: 58, text: "Second fix electrics done, kitchens fitted in three rooms.", delayMonths: 0 };

  it("starts from the last published progress and cannot go backwards", () => {
    expect(latestPercent(EMPTY_DASH, "sneinton-seven-bed-hmo")).toBe(46);
    expect(updateProblem(EMPTY_DASH, { ...input, percent: 40 })).toMatch(/cannot go backwards/);
    expect(updateProblem(EMPTY_DASH, { ...input, text: "Short" })).toMatch(/at least 20/);
    expect(updateProblem(EMPTY_DASH, input)).toBeNull();
  });

  it("posting, correcting and querying keep the original text", () => {
    let s = postUpdate(EMPTY_DASH, input, T);
    expect(latestPercent(s, input.developmentSlug)).toBe(58);
    const id = updatesFor(s, input.developmentSlug)[0].id;
    s = correctUpdate(s, id, "Kitchens fitted in two rooms, not three.", T);
    s = queryUpdate(s, id, "When will the fire doors be signed off?", T);
    const u = updatesFor(s, input.developmentSlug)[0];
    expect(u.text).toBe(input.text);
    expect(u.corrections).toHaveLength(1);
    expect(u.query?.text).toMatch(/fire doors/);
    expect(u.readByInvestor).toBe(true);
  });
});

describe("reviews and replies", () => {
  it("only repaid loans confirmed by both can be reviewed, once each", () => {
    const can = reviewableLoans(INVESTOR_LOANS, EMPTY_DASH).map((l) => l.id);
    expect(can.sort()).toEqual(["L-0954", "L-0987"]);
    expect(writeReview(EMPTY_DASH, INVESTOR_LOANS, "L-1042", 5, "A long enough review about a live loan.", T)).toBe(EMPTY_DASH);
    const s = writeReview(EMPTY_DASH, INVESTOR_LOANS, "L-0987", 4, "Kept me informed every month and repaid on the day agreed.", T);
    expect(s.reviews[0].operatorSlug).toBe("fernhollow");
    expect(reviewableLoans(INVESTOR_LOANS, s).map((l) => l.id)).toEqual(["L-0954"]);
  });

  it("the operator may reply once and cannot remove the review", () => {
    let s = writeReview(EMPTY_DASH, INVESTOR_LOANS, "L-0987", 3, "Repaid, but updates arrived late twice during the build.", T);
    const id = s.reviews[0].id;
    s = replyToReview(s, id, "Thank you. We now post updates on the first of each month.", T);
    expect(replyToReview(s, id, "A second reply that should not replace the first.", T)).toBe(s);
    expect(s.reviews).toHaveLength(1);
  });
});

describe("enquiries", () => {
  it("a reply needs words and each enquiry is answered once", () => {
    expect(answerEnquiry(EMPTY_DASH, "ENQ-3", "replied", T, "ok")).toBe(EMPTY_DASH);
    const s = answerEnquiry(EMPTY_DASH, "ENQ-3", "declined", T);
    expect(s.enquiries["ENQ-3"].status).toBe("declined");
    expect(answerEnquiry(s, "ENQ-3", "replied", T, "Happy to talk after all.")).toBe(s);
  });
});
