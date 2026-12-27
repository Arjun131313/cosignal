/**
 * The one proposition. Every page that describes what Gablevest is (homepage,
 * investor and operator pages, sign-up) reads from here, so the site cannot
 * pitch two different products again. Plain constants, no "use client", so
 * server components can import them.
 */

import { BRAND } from "./brand";

export const PROPOSITION = {
  headline: "Connect with trusted property operators.",
  lede: "Discover experienced developers, explore their projects and examine the evidence behind their track records before making an introduction.",
  /** One sentence used in sign-up. */
  short: "One shared record of each private property loan, confirmed by both the operator who borrows and the investor who lends.",
} as const;

/** How a loan goes, from first look to repayment. Shown once, on the homepage. */
export const JOURNEY = [
  { t: "Before you lend", d: "Ask the operator for a printed copy of their record. Links open only for approved investors, and for people who already have a loan with them. The record lists the loans they have put on here, including any repaid late, and whether the lender confirmed each one. It may not be everything they have borrowed, so ask." },
  { t: "When you agree a loan", d: "Settle the terms with your own solicitors. The money goes straight from investor to operator. One of you writes the loan down here and the other checks it." },
  { t: "While the work goes on", d: "The operator posts updates and photos. Each step waits until you have both confirmed it." },
  { t: "When repayment is due", d: "You each confirm whether the money came back. The due date, any delay and any disagreement stay on the record." },
] as const;

/** Questions people ask before looking further. Longer answers are on the trust page. */
export const HOME_QUESTIONS = [
  { q: "Do you check that an operator is good to lend to?", a: "No. We do not check identity yet, and we do not judge whether someone is a good borrower. We show which loans both sides confirmed. None of that says a future loan will be repaid. Take your own legal and financial advice." },
  { q: "Can an operator hide a late repayment?", a: "Not one recorded here. The first due date stays on the record, even after an extension. They may have borrowed elsewhere, so ask." },
  { q: "What happens when the two sides disagree?", a: "Say the operator records the money as repaid and the investor says only half arrived. It shows as disputed on the operator\u2019s record, with both accounts, until they settle it between them. We do not decide who is right." },
  { q: "Do you handle the money?", a: "Never. It goes straight from investor to operator, under an agreement your own solicitors write." },
  { q: "Is lending like this protected?", a: "No. Private loans like these are not covered by the Financial Services Compensation Scheme, and you could lose everything you lend." },
] as const;

/** What a member can do for real today, on their own loans. */
export const LIVE_TODAY = [
  "Record a loan you have already agreed, and invite the other side",
  "Confirm each step together, and message each other about it",
  "See every repayment date in one place",
  "Operators can print their track record, or share it with lenders they already have",
] as const;

/** What runs in the demonstration with fictional data only. */
export const DEMONSTRATION_ONLY = [
  "Finding operators, projects and investors",
  "Asking for an introduction",
  "Listing a project for investors to find",
] as const;

export const DEMONSTRATION_NOTE =
  "The marketplace is a demonstration with fictional people and projects. Introductions stay switched off for real users until we have written specialist regulatory advice.";

/** The sign-up acknowledgement. Covers both what is live and what is a demonstration. */
export const SIGN_UP_ACKNOWLEDGEMENT = `I understand the marketplace is a demonstration with fictional data and introductions are not live yet. Today I can record loans and milestones I have agreed privately. ${BRAND} never holds or moves money and does not give advice.`;

/** Shown beside every button that leads to sign-up, so nobody meets the invitation code by surprise. */
export const BETA_NOTE = "Accounts are by invitation only for now, so you need an invitation code to create one.";
