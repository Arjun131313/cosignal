/**
 * Membership prices, decided by the founder on 17 and 18 December 2026.
 * Operators pay a flat monthly fee. Capital investors are free. There is
 * no commission, no completion fee and no fee linked to any loan, because we
 * never arrange, hold or move money. Nobody can pay to improve a check or a
 * reputation score.
 */

export type Plan = {
  id: "investor" | "founding" | "standard" | "professional" | "business";
  name: string;
  /** Monthly price in whole pounds, before VAT where applicable. 0 = free. */
  monthlyPounds: number;
  who: string;
  /** "now": can be joined today. "later": opens once the founding places are taken. */
  available: "now" | "later";
  /** Working in the app today (loan records, milestones, messages, track record). */
  features: string[];
  /** Built, and switched off for real members until a solicitor has advised in writing. Made-up examples show it. */
  coming?: string[];
  /** Not built yet. */
  planned?: string[];
};

export const FOUNDING_PLACES = 50;

/**
 * Free trial for operators, decided by the founder on 25 December 2026. This is
 * the only place the length is set. It is wording only: billing is not built, so
 * no trial can start yet, and the pages say so.
 */
export const TRIAL_DAYS = 7;

/** "7 days free, then £40 a month", or null for a free plan. */
export function trialLabel(p: Pick<Plan, "monthlyPounds">, days = TRIAL_DAYS): string | null {
  if (p.monthlyPounds === 0 || days < 1) return null;
  return `${days} ${days === 1 ? "day" : "days"} free, then ${priceLabel(p)}`;
}

export const PLANS: Plan[] = [
  {
    id: "investor",
    name: "Capital investor",
    monthlyPounds: 0,
    who: "For people who lend privately to property operators",
    available: "now",
    features: ["Record and confirm loans you have made", "Private messages with each operator", "Repayment calendar and reports"],
    coming: ["Search, save and compare operators and projects once we have approved you", "See why a project fits what you look for, and why it does not", "Introductions, document rooms and meetings", "Alerts about new projects, on the site and by email"],
  },
  {
    id: "founding",
    name: "Founding operator",
    monthlyPounds: 40,
    who: `For the first ${FOUNDING_PLACES} operators. Your price stays at £40 for as long as you stay subscribed.`,
    available: "now",
    features: ["Loan records both sides confirm, and messages", "Shareable track record", "Repayment dates and reminders on the site", "A monthly update to each investor"],
    coming: ["Profile and project listings, once we have approved you", "Introductions, document rooms and a private investor list", "Alerts by email"],
  },
  {
    id: "standard",
    name: "Standard",
    monthlyPounds: 59,
    who: "For operators running one or two projects at a time",
    available: "later",
    features: ["Loan records both sides confirm, and messages", "Shareable track record"],
    coming: ["Profile, project listings and introductions"],
    planned: ["A limit of 2 live listings at once"],
  },
  {
    id: "professional",
    name: "Professional",
    monthlyPounds: 99,
    who: "For operators running several projects at once",
    available: "later",
    features: ["Everything in Standard", "A monthly update to each investor", "Past projects with before-and-after photos"],
    planned: ["A limit of 6 live listings at once"],
  },
  {
    id: "business",
    name: "Business",
    monthlyPounds: 149,
    who: "For property companies with a team",
    available: "later",
    features: ["Everything in Professional"],
    planned: ["No limit on live project listings", "Team logins with their own roles"],
  },
];

/** "£40 a month" or "Free" */
export function priceLabel(p: Pick<Plan, "monthlyPounds">): string {
  return p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds} a month`;
}
