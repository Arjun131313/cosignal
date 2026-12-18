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
  /** Built in the marketplace demonstration; switched on for real users only after regulatory advice. */
  coming?: string[];
};

export const FOUNDING_PLACES = 50;

export const PLANS: Plan[] = [
  {
    id: "investor",
    name: "Capital investor",
    monthlyPounds: 0,
    who: "For people with capital who want to back experienced property operators",
    available: "now",
    features: ["Record and confirm loans you have made", "Private messages with each operator", "Repayment calendar and reports"],
    coming: ["Browse, save and compare operators and developments", "Verified investor profile before any introduction", "Alerts when a saved search matches"],
  },
  {
    id: "founding",
    name: "Founding operator",
    monthlyPounds: 40,
    who: `For the first ${FOUNDING_PLACES} operators. Your price stays at £40 for as long as you stay subscribed.`,
    available: "now",
    features: ["Everything in Standard, at £40 instead of £59", "Shareable track record", "Repayment dashboard and maturity calendar"],
    coming: ["Marketplace profile and development listings", "Automatic monthly investor reports"],
  },
  {
    id: "standard",
    name: "Standard",
    monthlyPounds: 59,
    who: "For operators running one or two projects at a time",
    available: "later",
    features: ["Marketplace profile with a track record split by how we know each figure", "Up to 2 live development listings", "Two-key loan records, milestones and messages"],
  },
  {
    id: "professional",
    name: "Professional",
    monthlyPounds: 99,
    who: "For operators running several projects at once",
    available: "later",
    features: ["Everything in Standard", "Up to 6 live development listings", "Monthly construction updates and before-and-after galleries", "Automatic monthly investor reports"],
  },
  {
    id: "business",
    name: "Business",
    monthlyPounds: 149,
    who: "For property companies with a team",
    available: "later",
    features: ["Everything in Professional", "Unlimited development listings", "Team logins with their own roles", "Profile views and saves analytics"],
  },
];

/** "£40 a month" or "Free" */
export function priceLabel(p: Pick<Plan, "monthlyPounds">): string {
  return p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds} a month`;
}
