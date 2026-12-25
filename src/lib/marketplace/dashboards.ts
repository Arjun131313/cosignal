/**
 * FICTIONAL dashboard data for the demonstration investor ("Sam Ellery") and
 * operator (Fernhollow Homes). No interest rates or returns are shown: loan
 * terms are agreed privately and the platform only records what both sides
 * confirm. Amounts are capital lent.
 */

import { DEMO_PREFERENCES, describePreferences } from "./matching";
import { FERNHOLLOW_LOANS, investorLabel } from "./loan-book";

export type DemoLoan = {
  id: string;
  developmentSlug: string;
  operatorSlug: string;
  capital: number;
  start: string;
  due: string;
  /** Milestones confirmed: [operator, investor]. */
  milestones: { label: string; op: boolean; inv: boolean }[];
  status: "On track" | "Due soon" | "Repaid" | "Late";
};

/** The steps of every demonstration loan, on the dashboards and on the loan record alike. */
export const LOAN_STEPS = ["Terms privately agreed", "Legal agreements signed", "Funds sent independently", "Works started", "Works complete", "Capital repaid"] as const;

const m = (done: number, oneKey = 0) =>
  LOAN_STEPS.map((label, i) => ({
    label,
    op: i < done + oneKey,
    inv: i < done,
  }));

export const INVESTOR_LOANS: DemoLoan[] = [
  { id: "L-1042", developmentSlug: "sneinton-seven-bed-hmo", operatorSlug: "fernhollow", capital: 40_000, start: "2026-08-14", due: "2027-07-30", milestones: m(3, 1), status: "On track" },
  { id: "L-1031", developmentSlug: "armley-brrr-terrace", operatorSlug: "ashgrove-vale", capital: 25_000, start: "2026-03-02", due: "2027-02-26", milestones: m(4, 1), status: "Due soon" },
  { id: "L-1019", developmentSlug: "walthamstow-garden-flat", operatorSlug: "larchmere", capital: 30_000, start: "2026-05-11", due: "2027-05-10", milestones: m(4), status: "On track" },
  { id: "L-0987", developmentSlug: "beeston-five-bed-hmo", operatorSlug: "fernhollow", capital: 20_000, start: "2025-07-10", due: "2026-06-26", milestones: m(6), status: "Repaid" },
  { id: "L-0954", developmentSlug: "ouseburn-riverside-apartments", operatorSlug: "harbourline", capital: 35_000, start: "2024-11-01", due: "2026-02-27", milestones: m(6), status: "Repaid" },
];

/**
 * What happened, and when. An entry never says what to do next: that changes,
 * and the entry does not. `step` lets the page add today's answer beside it.
 */
export type DemoEvent = { date: string; text: string; kind: "confirmed" | "one-key" | "update" | "message" | "check"; step?: { loanId: string; label: string } };

export const INVESTOR_ACTIVITY: DemoEvent[] = [
  { date: "2026-12-16", text: "Fernhollow confirmed “Works started” on the Sneinton HMO.", kind: "one-key", step: { loanId: "L-1042", label: "Works started" } },
  { date: "2026-12-12", text: "New construction update: first fix under way in Sneinton (46% complete).", kind: "update" },
  { date: "2026-12-09", text: "Ashgrove & Vale booked the refinance valuation for the Armley terrace.", kind: "update" },
  { date: "2026-12-02", text: "Your proof of funds was received by the identity provider and is being reviewed.", kind: "check" },
  { date: "2026-11-28", text: "Larchmere confirmed “Works complete” on the Walthamstow flat, and you confirmed it too.", kind: "confirmed" },
  { date: "2026-11-21", text: "Daniel Okafor sent you a message about the Armley refinance.", kind: "message" },
];

export const INVESTOR_MESSAGES = [
  { from: "Daniel Okafor", company: "Ashgrove & Vale Living Ltd", operatorSlug: "ashgrove-vale", developmentSlug: "armley-brrr-terrace", preview: "The valuer is booked for 8 January. I'll share the report as soon as it lands.", date: "2026-12-09", unread: true },
  { from: "Hannah Fernley", company: "Fernhollow Homes Ltd", operatorSlug: "fernhollow", developmentSlug: "sneinton-seven-bed-hmo", preview: "Photos from this week's building control visit are on the update.", date: "2026-12-12", unread: true },
  { from: "Grace Adeyemi", company: "Larchmere Living Ltd", operatorSlug: "larchmere", developmentSlug: "walthamstow-garden-flat", preview: "Thanks for confirming. Lettings photos go up next week.", date: "2026-11-29", unread: false },
];

/**
 * Three different things, never blended: what the investor told us, what
 * somebody checked, and whether they may take part at all.
 */
export type InvestorCheck = {
  label: string;
  group: "checked" | "declared" | "eligibility";
  state: "verified" | "under_review" | "self_declared" | "not_started";
  detail: string;
};

export const INVESTOR_CHECK_STATES: Record<InvestorCheck["state"], string> = {
  verified: "Verified",
  under_review: "Under review",
  self_declared: "Self-declared",
  not_started: "Not started",
};

export const INVESTOR_CHECKS: InvestorCheck[] = [
  { label: "Identity", group: "checked", state: "verified", detail: "Photo ID matched to a live selfie by our identity provider, 3 March 2026." },
  { label: "Email and phone", group: "checked", state: "verified", detail: "Both confirmed with one-time codes, 3 March 2026." },
  { label: "Country of residence", group: "checked", state: "verified", detail: "United Kingdom, from the identity check and address." },
  { label: "Proof of funds", group: "checked", state: "under_review", detail: "With the specialist provider since 2 December 2026. Operators will only ever see that it passed, never the documents." },
  { label: "Capital available to lend", group: "declared", state: "self_declared", detail: "£100,000 to £250,000. You told us this. Nobody has checked it." },
  { label: "What you are looking for", group: "declared", state: "self_declared", detail: describePreferences(DEMO_PREFERENCES) },
  { label: "Eligibility", group: "eligibility", state: "not_started", detail: "The questions depend on the regulatory advice we are waiting for, so nobody can complete this yet." },
];

/** Enquiries name the investor only by reference and which checks they passed. */
export type OperatorEnquiry = { id: string; investorRef: string; checks: string; developmentSlug: string; date: string; note: string };

export const OPERATOR_ENQUIRIES: OperatorEnquiry[] = [
  { id: "ENQ-3", investorRef: "INV-1D6", checks: "identity checked by our provider; proof of funds seen by a specialist provider. Not a credit check", developmentSlug: "sneinton-seven-bed-hmo", date: "2026-12-15", note: "Asked about the HMO licence timetable." },
  { id: "ENQ-2", investorRef: "INV-9H3", checks: "identity checked by our provider; proof of funds seen by a specialist provider. Not a credit check", developmentSlug: "sneinton-seven-bed-hmo", date: "2026-12-11", note: "Asked for the valuation report." },
  { id: "ENQ-1", investorRef: "INV-2B5", checks: "identity checked by our provider; proof of funds seen by a specialist provider. Not a credit check. Has a previous loan with you confirmed by both sides", developmentSlug: "sneinton-seven-bed-hmo", date: "2026-12-03", note: "Asked whether you plan another project." },
];

export const OPERATOR_PROFILE_VIEWS = [
  { month: "Jul", views: 120, saves: 9 },
  { month: "Aug", views: 164, saves: 14 },
  { month: "Sep", views: 151, saves: 12 },
  { month: "Oct", views: 212, saves: 19 },
  { month: "Nov", views: 268, saves: 23 },
  { month: "Dec", views: 241, saves: 21 },
];

/**
 * What Fernhollow owes, by investor, without the investor's identity details.
 * Built from the loan book so the dashboard, the profile and the shared track
 * record always show the same outstanding figure. The latest repaid loan is
 * kept for context.
 */
export type OperatorRepayment = { ref: string; investor: string; project: string; developmentSlug?: string; capital: number; due: string; state: "On track" | "Repaid on time" };

export const OPERATOR_REPAYMENTS: OperatorRepayment[] = (() => {
  const toRow = (l: (typeof FERNHOLLOW_LOANS)[number]): OperatorRepayment => ({
    ref: l.ref,
    investor: investorLabel(l.lender),
    project: l.project,
    developmentSlug: l.developmentSlug,
    capital: l.amountPounds,
    due: l.due,
    state: l.outcome === "outstanding" ? "On track" : "Repaid on time",
  });
  const owed = FERNHOLLOW_LOANS.filter((l) => l.outcome === "outstanding").sort((a, b) => a.due.localeCompare(b.due));
  const lastRepaid = FERNHOLLOW_LOANS.filter((l) => l.outcome === "repaid_on_time").at(-1);
  return [...owed, ...(lastRepaid ? [lastRepaid] : [])].map(toRow);
})();
