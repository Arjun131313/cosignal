/**
 * Phase 7: the shared, FICTIONAL state behind the two demonstration
 * dashboards. The investor (Sam Ellery) and the operator (Fernhollow Homes)
 * act on the same records, so what one side does shows up on the other.
 *
 * Rules carried over from the product:
 * - a milestone is complete only when both sides confirm it; a dispute is
 *   permanent and cannot be confirmed away;
 * - construction updates can be corrected, never deleted or edited;
 * - reviews come only from a repaid loan both sides confirmed, and the
 *   operator can reply once but never hide one;
 * - operators see an investor's reference and which checks passed, never
 *   documents, balances or names.
 */

import type { DemoLoan } from "@/lib/marketplace/dashboards";

export type InvestorKey = { state: "confirmed" | "disputed"; at: string; reason?: string };

export type SiteUpdate = {
  id: string;
  developmentSlug: string;
  date: string;
  percent: number;
  text: string;
  delayMonths: number;
  corrections: { date: string; text: string }[];
  readByInvestor: boolean;
  query?: { date: string; text: string };
};

export type WrittenReview = { id: string; loanId: string; operatorSlug: string; developmentSlug: string; rating: 1 | 2 | 3 | 4 | 5; text: string; date: string };

export type EnquiryState = { status: "replied" | "declined"; at: string; reply?: string };

/** Grounds that can be checked. "I disagree with it" is answered with a reply instead. */
export const CHALLENGE_GROUNDS = ["It is about a different loan", "It states a fact that our records show is wrong", "It names or describes a private person", "It is abusive"] as const;
export type Challenge = { ground: string; evidence: string; at: string };

export type DashState = {
  /** Investor's key on a milestone, by `${loanId}:${label}`. */
  investorKeys: Record<string, InvestorKey>;
  updates: SiteUpdate[];
  reviews: WrittenReview[];
  /** Operator replies, by review id (seeded reviews and written ones). */
  replies: Record<string, { text: string; date: string }>;
  enquiries: Record<string, EnquiryState>;
  /** Reviews the operator has asked staff to look at, by review id. The review stays up meanwhile. */
  challenges: Record<string, Challenge>;
  next: number;
  fictional: true;
};

export const EMPTY_DASH: DashState = { investorKeys: {}, updates: [], reviews: [], replies: {}, enquiries: {}, challenges: {}, next: 1, fictional: true };

/** The last published progress on each development before the demo starts. */
export const SEEDED_PROGRESS: Record<string, number> = { "sneinton-seven-bed-hmo": 46 };

export const milestoneKey = (loanId: string, label: string) => `${loanId}:${label}`;

export type MilestoneView = { label: string; op: boolean; inv: boolean; disputed: boolean };

/** A loan's milestones with the investor's own keys from this browser applied. */
export function milestonesFor(loan: DemoLoan, s: DashState): MilestoneView[] {
  return loan.milestones.map((m) => {
    const k = s.investorKeys[milestoneKey(loan.id, m.label)];
    return { label: m.label, op: m.op, inv: m.inv || k?.state === "confirmed", disputed: k?.state === "disputed" };
  });
}

/** The first milestone the operator has confirmed and the investor has not answered. */
export function awaitingInvestor(loan: DemoLoan, s: DashState): MilestoneView | undefined {
  return milestonesFor(loan, s).find((m) => m.op && !m.inv && !m.disputed);
}

export function confirmMilestone(s: DashState, loan: DemoLoan, label: string, today: string): DashState {
  const m = milestonesFor(loan, s).find((x) => x.label === label);
  if (!m || !m.op || m.inv || m.disputed) return s;
  return { ...s, investorKeys: { ...s.investorKeys, [milestoneKey(loan.id, label)]: { state: "confirmed", at: today } } };
}

export function disputeProblem(reason: string): string | null {
  return reason.trim().length < 10 ? "Say what is wrong in a sentence (at least 10 characters), so the operator can answer it." : null;
}

/** A dispute is recorded permanently. Nothing in the demo can remove it. */
export function disputeMilestone(s: DashState, loan: DemoLoan, label: string, reason: string, today: string): DashState {
  const m = milestonesFor(loan, s).find((x) => x.label === label);
  if (!m || !m.op || m.inv || m.disputed || disputeProblem(reason)) return s;
  return { ...s, investorKeys: { ...s.investorKeys, [milestoneKey(loan.id, label)]: { state: "disputed", at: today, reason: reason.trim().slice(0, 500) } } };
}

export const updatesFor = (s: DashState, slug: string) => s.updates.filter((u) => u.developmentSlug === slug).sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));

export function latestPercent(s: DashState, slug: string): number {
  const mine = updatesFor(s, slug)[0];
  return mine ? mine.percent : (SEEDED_PROGRESS[slug] ?? 0);
}

export type UpdateInput = { developmentSlug: string; percent: number; text: string; delayMonths: number };

export function updateProblem(s: DashState, u: UpdateInput): string | null {
  if (!u.developmentSlug) return "Choose which development this update is about.";
  if (!Number.isFinite(u.percent) || u.percent < 0 || u.percent > 100) return "Progress must be between 0% and 100%.";
  const last = latestPercent(s, u.developmentSlug);
  if (u.percent < last) return `The last update said ${last}% complete. Progress cannot go backwards: add a correction to that update instead.`;
  if (u.text.trim().length < 20) return "Describe the progress in a sentence or two (at least 20 characters).";
  if (!Number.isFinite(u.delayMonths) || u.delayMonths < 0 || u.delayMonths > 36) return "A delay must be between 0 and 36 months.";
  return null;
}

export function postUpdate(s: DashState, u: UpdateInput, today: string): DashState {
  if (updateProblem(s, u)) return s;
  const update: SiteUpdate = {
    id: `UPD-${s.next}`,
    developmentSlug: u.developmentSlug,
    date: today,
    percent: Math.round(u.percent),
    text: u.text.trim().slice(0, 1000),
    delayMonths: Math.round(u.delayMonths),
    corrections: [],
    readByInvestor: false,
  };
  return { ...s, updates: [...s.updates, update], next: s.next + 1 };
}

/** Corrections are added underneath; the original text never changes. */
export function correctUpdate(s: DashState, id: string, text: string, today: string): DashState {
  if (text.trim().length < 10) return s;
  return { ...s, updates: s.updates.map((u) => (u.id === id ? { ...u, corrections: [...u.corrections, { date: today, text: text.trim().slice(0, 500) }] } : u)) };
}

export const markRead = (s: DashState, id: string): DashState => ({ ...s, updates: s.updates.map((u) => (u.id === id ? { ...u, readByInvestor: true } : u)) });

export function queryUpdate(s: DashState, id: string, text: string, today: string): DashState {
  if (text.trim().length < 10) return s;
  return { ...s, updates: s.updates.map((u) => (u.id === id && !u.query ? { ...u, readByInvestor: true, query: { date: today, text: text.trim().slice(0, 500) } } : u)) };
}

/** Repaid loans, confirmed by both, that the investor has not reviewed yet. */
export function reviewableLoans(loans: DemoLoan[], s: DashState): DemoLoan[] {
  return loans.filter((l) => l.status === "Repaid" && l.milestones.every((m) => m.op && m.inv) && !s.reviews.some((r) => r.loanId === l.id));
}

export function reviewProblem(rating: number, text: string): string | null {
  if (![1, 2, 3, 4, 5].includes(rating)) return "Choose a rating from 1 to 5 stars.";
  if (text.trim().length < 30) return "Write a few sentences about how the loan went (at least 30 characters).";
  return null;
}

export function writeReview(s: DashState, loans: DemoLoan[], loanId: string, rating: number, text: string, today: string): DashState {
  const loan = reviewableLoans(loans, s).find((l) => l.id === loanId);
  if (!loan || reviewProblem(rating, text)) return s;
  const review: WrittenReview = {
    id: `REV-${s.next}`,
    loanId,
    operatorSlug: loan.operatorSlug,
    developmentSlug: loan.developmentSlug,
    rating: rating as WrittenReview["rating"],
    text: text.trim().slice(0, 1000),
    date: today,
  };
  return { ...s, reviews: [...s.reviews, review], next: s.next + 1 };
}

/** One reply per review. The review itself can never be hidden or removed. */
export function replyToReview(s: DashState, reviewId: string, text: string, today: string): DashState {
  if (s.replies[reviewId] || text.trim().length < 10) return s;
  return { ...s, replies: { ...s.replies, [reviewId]: { text: text.trim().slice(0, 500), date: today } } };
}

export function challengeProblem(ground: string, evidence: string): string | null {
  if (!(CHALLENGE_GROUNDS as readonly string[]).includes(ground)) return "Choose what is wrong with the review.";
  if (evidence.trim().length < 20) return "Say what shows this, in a sentence (at least 20 characters).";
  return null;
}

/** One challenge per review. It never hides the review: only staff could, and only on these grounds. */
export function challengeReview(s: DashState, id: string, ground: string, evidence: string, today: string): DashState {
  if (s.challenges[id] || challengeProblem(ground, evidence)) return s;
  return { ...s, challenges: { ...s.challenges, [id]: { ground, evidence: evidence.trim().slice(0, 500), at: today } } };
}

export function answerEnquiry(s: DashState, id: string, status: EnquiryState["status"], today: string, reply?: string): DashState {
  if (s.enquiries[id]) return s;
  if (status === "replied" && (!reply || reply.trim().length < 10)) return s;
  return { ...s, enquiries: { ...s.enquiries, [id]: { status, at: today, reply: reply?.trim().slice(0, 500) } } };
}
