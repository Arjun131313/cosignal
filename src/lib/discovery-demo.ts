/**
 * Fictional data for the discovery preview (/discover). Discovery is NOT live:
 * it stays switched off until a written legal assessment says it can be done
 * lawfully (see docs/ROADMAP.md). Nothing here is a real person, company,
 * project or loan. Company numbers use the ZZ prefix, which Companies House
 * does not issue, and no listing shows an interest rate or a return.
 */

export type DiscoveryOperator = {
  slug: string;
  name: string;
  companyNumber: string;
  focus: string;
  region: string;
  memberSince: string;
  loansRecorded: number;
  /** Loans the lender joined and recorded with the same terms (two keys). */
  confirmedByBoth: number;
  /** Of the confirmed loans that have reached their due date. */
  repaidOnTimeConfirmed: number;
  dueConfirmed: number;
  delaysReported: number;
  openDisputes: number;
  /** Where the full sample record lives, if there is one. */
  profileHref?: string;
};

export const DISCOVERY_OPERATORS: DiscoveryOperator[] = [
  {
    slug: "fernhollow",
    name: "Fernhollow Homes Ltd",
    companyNumber: "ZZ000042",
    focus: "HMO conversions and small refurbishments",
    region: "East Midlands",
    memberSince: "2023-01-11",
    loansRecorded: 12,
    confirmedByBoth: 9,
    repaidOnTimeConfirmed: 6,
    dueConfirmed: 7,
    delaysReported: 1,
    openDisputes: 0,
    profileHref: "/sample-profile",
  },
  {
    slug: "brackenwold",
    name: "Brackenwold Developments Ltd",
    companyNumber: "ZZ000051",
    focus: "Small new-build schemes of two to six homes",
    region: "North West",
    memberSince: "2024-05-02",
    loansRecorded: 5,
    confirmedByBoth: 3,
    repaidOnTimeConfirmed: 1,
    dueConfirmed: 2,
    delaysReported: 1,
    openDisputes: 1,
  },
  {
    slug: "saltmere",
    name: "Saltmere Property Ltd",
    companyNumber: "ZZ000063",
    focus: "Commercial to residential conversions",
    region: "South West",
    memberSince: "2025-03-19",
    loansRecorded: 3,
    confirmedByBoth: 1,
    repaidOnTimeConfirmed: 0,
    dueConfirmed: 0,
    delaysReported: 0,
    openDisputes: 0,
  },
];

export type RaiseListing = {
  operatorSlug: string;
  project: string;
  region: string;
};

/**
 * One example of an operator saying they are raising private finance. No
 * amount, term, rate or return: even fictional figures could read as a real
 * opportunity (financial promotion risk), so the preview shows placeholders.
 */
export const EXAMPLE_RAISE: RaiseListing = {
  operatorSlug: "fernhollow",
  project: "Seven-bed HMO conversion",
  region: "East Midlands",
};

export function operatorBySlug(slug: string): DiscoveryOperator | undefined {
  return DISCOVERY_OPERATORS.find((o) => o.slug === slug);
}

/** "5 of 6" or "None due yet". Never a percentage, which reads like a performance claim. */
export function repaidOnTimeLabel(o: Pick<DiscoveryOperator, "repaidOnTimeConfirmed" | "dueConfirmed">): string {
  return o.dueConfirmed === 0 ? "None due yet" : `${o.repaidOnTimeConfirmed} of ${o.dueConfirmed}`;
}
