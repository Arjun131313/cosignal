/**
 * The one proposition. Every page that describes what Cosignal is (homepage,
 * investor and operator pages, sign-up) reads from here, so the site cannot
 * pitch two different products again. Plain constants, no "use client", so
 * server components can import them.
 */

import { BRAND } from "./brand";

export const PROPOSITION = {
  eyebrow: "The property investment network",
  headline: "Connecting property expertise with private capital.",
  lede: "Look up property operators by what they have built, borrowed and repaid. Every figure says how we know it: the operator's word, both sides confirming, or an independent check.",
  /** One sentence used under page titles and in sign-up. */
  short: "A network where private capital investors discover and check property operators, then track every project together once terms are agreed privately. Discovery runs as a demonstration with fictional data today.",
} as const;

/** Four steps, in the same words on every page. `brief` is the homepage on a phone. */
export const JOURNEY = [
  { key: "discover", title: "Discover", text: "Browse operators and developments by strategy, location and a track record split into self-reported, confirmed by both sides and independently verified.", brief: "Browse operators and developments by place, strategy and track record." },
  { key: "check", title: "Check", text: "See an operator's Companies House record: status, officers, insolvency history and charges. It says when it was read and what it leaves out. Identity and reference checks are planned.", brief: "See an operator's Companies House record, when it was read and what it leaves out. Identity and reference checks are planned." },
  { key: "agree", title: "Agree privately", text: "Investor and operator agree terms between themselves with their own solicitors. We never set rates, hold or move money, or sign anything.", brief: "Agree terms between yourselves, with your own solicitors. We never hold or move money." },
  { key: "track", title: "Track together", text: "Every milestone, from funds sent to capital repaid, counts only when both sides confirm it. Delays and disputes stay on the record for good.", brief: "Every milestone counts only when both sides confirm it. Delays and disputes stay on the record." },
] as const;

/** What a member can do for real today, on their own loans. */
export const LIVE_TODAY = [
  "Record a loan you have agreed privately and invite the other side",
  "Confirm each milestone with two keys, so disputes show as disputed",
  "Message the other side about a loan",
  "Repayment calendar, due dates for your own calendar app and monthly reports",
  "A track record you can share with signed-in members",
  "Operators can add past projects, labelled as self-reported (investors see them once listings open)",
] as const;

/** What runs in the demonstration with fictional data only. */
export const DEMONSTRATION_ONLY = [
  "Discovering operators, developments and investors (all fictional)",
  "Introductions and expressions of interest",
  "Listing a development for investors to find",
  "Shared document rooms for a development",
] as const;

export const DEMONSTRATION_NOTE =
  "The marketplace runs in demonstration mode with fictional data. Introductions stay switched off for real users until we have written specialist regulatory advice.";

/** The sign-up acknowledgement. Covers both what is live and what is a demonstration. */
export const SIGN_UP_ACKNOWLEDGEMENT = `I understand the marketplace is a demonstration with fictional data and introductions are not live yet. Today I can record loans and milestones I have agreed privately. ${BRAND} never holds or moves money and does not give advice.`;

/** Shown beside every button that leads to sign-up, so nobody meets the invitation code by surprise. */
export const BETA_NOTE = "Accounts are by invitation only for now, so you need an invitation code to create one.";
