/**
 * The one proposition. Every page that describes what Cosignal is (homepage,
 * investor and operator pages, sign-up) reads from here, so the site cannot
 * pitch two different products again. Plain constants, no "use client", so
 * server components can import them.
 */

import { BRAND } from "./brand";

export const PROPOSITION = {
  headline: "Check a property operator\u2019s track record before you lend.",
  lede: `Property operators borrow privately to buy and improve buildings. ${BRAND} keeps one shared record of each loan, and a step counts only when the operator and the investor both confirm it.`,
  /** One sentence used in sign-up. */
  short: "One shared record of each private property loan, confirmed by both the operator who borrows and the investor who lends.",
} as const;

/** Four steps, in the same words on every page. One short sentence each. */
export const JOURNEY = [
  { key: "discover", title: "Look", text: "Browse operators and their projects. This part is a demonstration with made-up people today." },
  { key: "check", title: "Check", text: "See the loans an operator has recorded here, and anything late or disputed. It may not be everything they have borrowed." },
  { key: "agree", title: "Agree", text: "Agree the loan between yourselves, with your own solicitors. We never hold or move money." },
  { key: "track", title: "Track", text: "Tick off each step together, from money sent to money repaid. It counts when you both confirm." },
] as const;

/** What a member can do for real today, on their own loans. */
export const LIVE_TODAY = [
  "Record a loan you have already agreed, and invite the other side",
  "Confirm each step together, and message each other about it",
  "See every repayment date in one place",
  "Operators can share a track record with signed-in members",
] as const;

/** What runs in the demonstration with fictional data only. */
export const DEMONSTRATION_ONLY = [
  "Finding operators, projects and investors",
  "Asking for an introduction",
  "Listing a project for investors to find",
] as const;

export const DEMONSTRATION_NOTE =
  "Everyone in the marketplace is made up. Introductions stay switched off for real users until we have written specialist regulatory advice.";

/** The sign-up acknowledgement. Covers both what is live and what is a demonstration. */
export const SIGN_UP_ACKNOWLEDGEMENT = `I understand the marketplace is a demonstration with fictional data and introductions are not live yet. Today I can record loans and milestones I have agreed privately. ${BRAND} never holds or moves money and does not give advice.`;

/** Shown beside every button that leads to sign-up, so nobody meets the invitation code by surprise. */
export const BETA_NOTE = "Accounts are by invitation only for now, so you need an invitation code to create one.";
