/**
 * Marketplace demonstration data model. Everything typed here is FICTIONAL:
 * the marketplace runs in demonstration mode until specialist regulatory
 * advice says live introductions can be switched on (see docs/ROADMAP.md).
 */

export const STRATEGIES = ["HMO", "BRRR", "Refurbishment", "Commercial conversion", "New build", "Buy-to-let"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export const PROPERTY_TYPES = ["Terraced house", "Semi-detached house", "Detached house", "Flats", "Mixed-use", "Office building", "Former mill", "Land with planning"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const STAGES = ["Acquisition", "Planning", "Construction", "Refurbishment", "Refinance", "Completed"] as const;
export type Stage = (typeof STAGES)[number];

export const SECURITY = ["First legal charge", "Second legal charge", "Debenture", "Personal guarantee"] as const;
export type Security = (typeof SECURITY)[number];

export const REGIONS = [
  "London",
  "South East",
  "South West",
  "East of England",
  "East Midlands",
  "West Midlands",
  "North West",
  "North East",
  "Yorkshire and the Humber",
  "Wales",
  "Scotland",
] as const;
export type Region = (typeof REGIONS)[number];

/**
 * How much weight a fact can bear. Shown beside every figure on a profile.
 * - self: typed in by the operator, not checked
 * - both: confirmed by both parties to a loan on Gablevest (two keys)
 * - verified: checked against an independent source (registry, document, provider)
 */
export type Evidence = "self" | "both" | "verified";

/** `district` is the first half of a postcode ("NG2"). A full postcode is never stored: it can point to one street. */
export type Place = { town: string; region: Region; district: string; lat: number; lng: number };

export type CheckState = "passed" | "attention" | "pending" | "not-started";

export type VerificationCheck = {
  key: string;
  label: string;
  state: CheckState;
  /** What was checked, from where. */
  detail: string;
  /** When it was last checked (ISO date). */
  checkedOn?: string;
  /** What the check does not tell you. */
  limit: string;
};

export type Person = { name: string; role: string; bio?: string; years?: number };

export type Review = {
  id: string;
  /** Pseudonymous: investors are never named on a profile. */
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  date: string;
  developmentSlug?: string;
  text: string;
  /** Left by the other key on a loan both parties confirmed. Unverified reviews are not accepted. */
  confirmedCounterparty: true;
  /** One to five for each of the investor's points, in the order of REVIEW_POINTS.investor. */
  points?: number[];
  reply?: string;
};

export type DirectorRecord = { company: string; number: string; role: string; from: string; to?: string; status: "Active" | "Dissolved (voluntary)" | "Dormant" };

export type YearPoint = { year: number; raised: number; repaid: number };

export type Operator = {
  slug: string;
  company: string;
  companyNumber: string;
  incorporated: string;
  initials: string;
  /** Brand tint used on the company mark. */
  tint: string;
  lead: Person;
  team: Person[];
  headline: string;
  bio: string;
  background: string;
  base: Place;
  areas: Region[];
  yearsExperience: number;
  strategies: Strategy[];
  propertyTypes: PropertyType[];
  memberSince: string;
  plan: "Founding" | "Standard" | "Professional" | "Business";
  /** Developments finished and exited. */
  completed: number;
  /** Live projects. */
  current: number;
  /** Pounds, split by evidence so nothing is blended. */
  raised: Record<Evidence, number>;
  repaid: Record<Evidence, number>;
  outstanding: number;
  /** Loans that reached their due date and were confirmed by both parties. */
  loansDue: number;
  repaidOnTime: number;
  lateRepayments: number;
  defaults: number;
  disputes: { open: number; resolved: number };
  repeatInvestors: number;
  totalInvestors: number;
  history: YearPoint[];
  directorHistory: DirectorRecord[];
  checks: VerificationCheck[];
  /** Companies House charges registered vs loans recorded on Gablevest: stops selective disclosure. */
  chargesRegistered: number;
  chargesRecorded: number;
  reviews: Review[];
  /** Fictional demonstration flag, always true here. */
  fictional: true;
};

export type Money = { label: string; amount: number };

export type TimelineStep = { date: string; label: string; state: "done" | "current" | "next" };

export type ConstructionUpdate = { month: string; title: string; text: string; progress: number; photo?: string };

export type DevDocument = { name: string; kind: "Valuation" | "Title" | "Planning" | "Insurance" | "Build" | "Legal"; evidence: Evidence; pages: number };

export type Risk = { title: string; detail: string; mitigation: string };

/** How private capital is repaid. A refinance releases a share (ltv) of the finished value; a sale releases the price less selling costs. */
export type Exit = { route: "Refinance"; ltv: number; detail: string } | { route: "Sale"; detail: string };

export const EXIT_ROUTES = ["Refinance", "Sale"] as const satisfies readonly Exit["route"][];
export type ExitRoute = (typeof EXIT_ROUTES)[number];

export type Development = {
  slug: string;
  title: string;
  operatorSlug: string;
  strategy: Strategy;
  propertyType: PropertyType;
  stage: Stage;
  place: Place & { area: string };
  /** File stems in /public/photos. First is the cover. */
  photos: string[];
  before?: string;
  after?: string;
  summary: string;
  description: string;
  purchasePrice: number;
  refurbBudget: number;
  /** Fees, finance costs and contingency. */
  otherCosts: number;
  gdv: number;
  operatorContribution: number;
  existingBorrowing: number;
  fundingRequired: number;
  minimumParticipation: number;
  durationMonths: number;
  security: Security;
  exit: Exit;
  useOfFunds: Money[];
  risks: Risk[];
  timeline: TimelineStep[];
  contractor: { name: string; years: number; note: string };
  documents: DevDocument[];
  updates: ConstructionUpdate[];
  listed: string;
  enquiries: number;
  status: "Seeking capital" | "Fully committed" | "Completed";
  fictional: true;
};
