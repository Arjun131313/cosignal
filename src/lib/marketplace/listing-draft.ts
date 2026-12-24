import { breakEvenFall, downsideTable, type DownsideRow } from "./filters";
import type { Development, Exit, PropertyType, Region, Security, Stage, Strategy } from "./types";

/**
 * A development listing an operator drafts in the DEMONSTRATION. Pure logic:
 * the form keeps the draft in the browser only, and "submitting" it puts it in
 * a simulated staff review. Nothing is published to anyone.
 *
 * Rules kept here:
 *   - The funding need is always derived from the cost stack, never typed.
 *   - No interest rate, yield or return may appear anywhere on a listing.
 *   - Every figure is self-reported by the operator until documents are checked.
 */

export type ListingDraft = {
  title: string;
  summary: string;
  strategy: Strategy | "";
  propertyType: PropertyType | "";
  stage: Stage;
  town: string;
  region: Region | "";
  purchasePrice: number;
  refurbBudget: number;
  otherCosts: number;
  gdv: number;
  operatorContribution: number;
  existingBorrowing: number;
  minimumParticipation: number;
  durationMonths: number;
  security: Security;
  exitRoute: Exit["route"];
  /** Share of the finished value a refinance releases, e.g. 0.75. Ignored for a sale. */
  refinanceLtv: number;
};

export const EMPTY_DRAFT: ListingDraft = {
  title: "",
  summary: "",
  strategy: "",
  propertyType: "",
  stage: "Acquisition",
  town: "",
  region: "",
  purchasePrice: 0,
  refurbBudget: 0,
  otherCosts: 0,
  gdv: 0,
  operatorContribution: 0,
  existingBorrowing: 0,
  minimumParticipation: 10_000,
  durationMonths: 12,
  security: "First legal charge",
  exitRoute: "Refinance",
  refinanceLtv: 0.75,
};

export function draftTotalCost(d: ListingDraft): number {
  return d.purchasePrice + d.refurbBudget + d.otherCosts;
}

/** What private capital is being sought: whatever the costs are not covered by the operator's money and existing borrowing. */
export function draftFunding(d: ListingDraft): number {
  return Math.max(0, draftTotalCost(d) - d.operatorContribution - d.existingBorrowing);
}

/**
 * Words that would turn a listing into a promise of returns. Listings never
 * show rates or returns: terms are agreed privately between the parties.
 */
const RETURN_WORDS = /(\d\s*%|\bper cent\b|\bpercent\b|\breturns?\b|\byields?\b|\binterest\b|\bguarantee[ds]?\b|\brisk[- ]free\b|\bsafe\b|\bpassive income\b|\bROI\b|\bearn(s|ings)?\b|\bprofits?\b|\bp\.a\.|\bprotected\b)/i;

export function returnClaim(text: string): string | null {
  const m = text.match(RETURN_WORDS);
  return m ? m[0] : null;
}

export type DraftProblem = { field: keyof ListingDraft | "costs"; message: string };

/** Everything that stops a draft going to staff review, in the order the form shows it. */
export function draftProblems(d: ListingDraft): DraftProblem[] {
  const p: DraftProblem[] = [];
  if (!d.title.trim()) p.push({ field: "title", message: "Give the listing a title." });
  for (const field of ["title", "summary"] as const) {
    const hit = returnClaim(d[field]);
    if (hit) p.push({ field, message: `Remove “${hit}” from the ${field}. Listings never mention rates, returns or guarantees: terms are agreed privately.` });
  }
  if (!d.strategy) p.push({ field: "strategy", message: "Choose a strategy." });
  if (!d.propertyType) p.push({ field: "propertyType", message: "Choose a property type." });
  if (!d.town.trim()) p.push({ field: "town", message: "Add the town. Street names are never shown." });
  if (!d.region) p.push({ field: "region", message: "Choose a region." });
  if (d.purchasePrice <= 0) p.push({ field: "purchasePrice", message: "Enter the purchase price." });
  if (d.gdv <= 0) p.push({ field: "gdv", message: "Enter the expected finished value." });
  else if (d.gdv < draftTotalCost(d)) p.push({ field: "gdv", message: "The finished value is below the total cost. Check the figures before listing." });
  if (draftFunding(d) <= 0) p.push({ field: "costs", message: "Your own money and existing borrowing already cover the costs, so there is nothing to seek." });
  if (d.minimumParticipation < 10_000) p.push({ field: "minimumParticipation", message: "The smallest loan considered must be at least £10,000." });
  if (draftFunding(d) > 0 && d.minimumParticipation > draftFunding(d)) p.push({ field: "minimumParticipation", message: "The smallest loan considered is more than the funding sought." });
  if (d.durationMonths < 3 || d.durationMonths > 36) p.push({ field: "durationMonths", message: "Loan length must be between 3 and 36 months." });
  if (d.exitRoute === "Refinance" && (d.refinanceLtv < 0.5 || d.refinanceLtv > 0.8))
    p.push({ field: "refinanceLtv", message: "Refinance loan to value must be between 50% and 80%." });
  return p;
}

/** The draft in the marketplace's shape, so the preview uses exactly the same downside maths as published listings. */
export function draftAsDevelopment(d: ListingDraft): Development {
  const exit: Exit =
    d.exitRoute === "Refinance"
      ? { route: "Refinance", ltv: d.refinanceLtv, detail: `Refinance at ${Math.round(d.refinanceLtv * 100)}% of the finished value.` }
      : { route: "Sale", detail: "Sale of the finished property." };
  return {
    slug: "draft",
    title: d.title || "Untitled draft",
    operatorSlug: "draft",
    strategy: (d.strategy || "HMO") as Strategy,
    propertyType: (d.propertyType || "Terraced house") as PropertyType,
    stage: d.stage,
    place: { town: d.town, region: (d.region || "London") as Region, district: "", lat: 0, lng: 0, area: "" },
    photos: [],
    summary: d.summary,
    description: d.summary,
    purchasePrice: d.purchasePrice,
    refurbBudget: d.refurbBudget,
    otherCosts: d.otherCosts,
    gdv: d.gdv,
    operatorContribution: d.operatorContribution,
    existingBorrowing: d.existingBorrowing,
    fundingRequired: draftFunding(d),
    minimumParticipation: d.minimumParticipation,
    durationMonths: d.durationMonths,
    security: d.security,
    exit,
    useOfFunds: [],
    risks: [],
    timeline: [],
    contractor: { name: "", years: 0, note: "" },
    documents: [],
    updates: [],
    listed: "",
    enquiries: 0,
    status: "Seeking capital",
    fictional: true,
  };
}

export function draftDownside(d: ListingDraft): { rows: DownsideRow[]; breakEven: number } | null {
  if (d.gdv <= 0 || draftFunding(d) <= 0) return null;
  const dev = draftAsDevelopment(d);
  return { rows: downsideTable(dev), breakEven: breakEvenFall(dev) };
}

/** A worked fictional example the form can fill in, so nobody types a real address. */
export const EXAMPLE_DRAFT: ListingDraft = {
  ...EMPTY_DRAFT,
  title: "Six-bed HMO conversion, Long Eaton (fictional)",
  summary: "A four-bed terrace converted into a six-bed licensed HMO near the station.",
  strategy: "HMO",
  propertyType: "Terraced house",
  town: "Long Eaton",
  region: "East Midlands",
  purchasePrice: 190_000,
  refurbBudget: 85_000,
  otherCosts: 25_000,
  gdv: 380_000,
  operatorContribution: 60_000,
  existingBorrowing: 0,
  minimumParticipation: 20_000,
  durationMonths: 15,
};
