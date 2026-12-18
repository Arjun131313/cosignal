/**
 * Membership prices, decided by the founder on 17 and 18 December 2026.
 * Operators pay a flat monthly fee. Lenders and investors are free. There is
 * no commission and no fee linked to any loan, because we never arrange,
 * hold or move money.
 */

export type Plan = {
  id: "investor" | "founding" | "standard" | "professional" | "business";
  name: string;
  /** Monthly price in whole pounds, before VAT where applicable. 0 = free. */
  monthlyPounds: number;
  who: string;
  available: "now" | "later";
  /** Available in the app today. */
  features: string[];
  /** Planned; shown as "coming". */
  coming?: string[];
};

export const FOUNDING_PLACES = 50;

export const PLANS: Plan[] = [
  {
    id: "investor",
    name: "Lender",
    monthlyPounds: 0,
    who: "For people who lend privately to property operators",
    available: "now",
    features: ["Record and confirm loans you made", "Private messages with the other party"],
    coming: ["View a track record an operator shares with you", "Monthly reports from operators you lend to"],
  },
  {
    id: "founding",
    name: "Founding operator",
    monthlyPounds: 40,
    who: `For the first ${FOUNDING_PLACES} operators. Your price stays at £40 while you remain a member.`,
    available: "now",
    features: ["Unlimited loan records", "Two-key milestones for every loan", "Private messages with each lender"],
    coming: ["Shareable track record link", "Repayment dashboard and maturity calendar", "Monthly reports for your lenders"],
  },
  {
    id: "standard",
    name: "Standard operator",
    monthlyPounds: 59,
    who: "For operators who join after the founding places are taken",
    available: "later",
    features: ["Everything in Founding"],
  },
  {
    id: "professional",
    name: "Professional operator",
    monthlyPounds: 99,
    who: "For operators running several projects at once",
    available: "later",
    features: ["Everything in Standard", "Project portfolio with before-and-after gallery", "Company and director history"],
  },
  {
    id: "business",
    name: "Business",
    monthlyPounds: 149,
    who: "For companies with a team",
    available: "later",
    features: ["Everything in Professional", "Several team logins"],
  },
];

/** "£40 a month" or "Free" */
export function priceLabel(p: Pick<Plan, "monthlyPounds">): string {
  return p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds} a month`;
}
