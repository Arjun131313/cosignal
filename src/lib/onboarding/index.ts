import { BRAND } from "@/lib/brand";
import { FIXTURE_COMPANIES } from "../companies-house/fixtures";
import { isActiveDirector, namesMatch } from "../companies-house/match";
import type { ChBundle } from "../companies-house/types";

/**
 * Sign-up checks for the DEMONSTRATION. Pure functions, no network, nothing
 * paid: identity and proof of funds are simulated, and the company lookup
 * reads the fictional Companies House fixtures (ZZ numbers only). The same
 * shapes are meant to carry the real providers' results later.
 *
 * Rules kept here:
 *   - We never decide eligibility or score credit. Investor category is
 *     self-declared and labelled as such.
 *   - A director match is a hint for staff ("possible match"), never a pass
 *     until staff confirm it. Self-declared and self-reported answers are
 *     "declared", never green.
 *   - Operators only ever see that an investor check passed, never documents,
 *     balances or amounts.
 */

export type Side = "investor" | "operator";
/**
 * passed: a fact confirmed by someone other than the member (green).
 * declared: the member's own answers, complete but not checked by anyone (neutral, never green).
 * attention: needs staff review (amber). pending: waiting on a reply.
 */
export type CheckState = "passed" | "declared" | "attention" | "pending" | "not_started";

export type Check = {
  key: string;
  label: string;
  state: CheckState;
  /** What was checked. */
  detail: string;
  /** Where the answer came from. */
  source: string;
  checkedOn?: string;
  /** What the check does not tell you. */
  limit: string;
};

/* ------------------------------------------------------------------ */
/* Simulated providers                                                  */
/* ------------------------------------------------------------------ */

/** The demo lets the visitor choose the provider's answer, so both paths can be tried. */
export type SimulatedOutcome = "pass" | "attention";

export type IdentityResult = { outcome: SimulatedOutcome; checkedOn: string };

export function simulateIdentity(outcome: SimulatedOutcome, today: string): IdentityResult {
  return { outcome, checkedOn: today };
}

/** Capital bands, in pounds. Investors declare one; the simulated provider confirms evidence for one. */
export const CAPITAL_BANDS = [
  { key: "10-50", label: "£10,000 to £50,000", min: 10_000 },
  { key: "50-100", label: "£50,000 to £100,000", min: 50_000 },
  { key: "100-250", label: "£100,000 to £250,000", min: 100_000 },
  { key: "250+", label: "More than £250,000", min: 250_000 },
] as const;
export type CapitalBand = (typeof CAPITAL_BANDS)[number]["key"];

export function bandMin(b: CapitalBand): number {
  return CAPITAL_BANDS.find((x) => x.key === b)!.min;
}

/** Proof of funds passes when the evidence the provider saw reaches the bottom of the declared band. */
export function proofOfFundsPasses(declared: CapitalBand, evidenced: CapitalBand): boolean {
  return bandMin(evidenced) >= bandMin(declared);
}

/* ------------------------------------------------------------------ */
/* Risk understanding                                                   */
/* ------------------------------------------------------------------ */

export const RISK_QUESTIONS = [
  {
    key: "capital",
    q: "If the project goes badly, could you lose some or all of the money you lend?",
    options: ["Yes", "No, the property protects me fully"],
    answer: 0,
    why: "Security can fall in value or take a long time to enforce. You can lose some or all of your money.",
  },
  {
    key: "fscs",
    q: "Is a private loan to a property operator protected by the Financial Services Compensation Scheme?",
    options: ["Yes", "No"],
    answer: 1,
    why: "Private loans like these are not covered by the FSCS.",
  },
  {
    key: "liquidity",
    q: "Can you usually get your money back early if you need it?",
    options: ["Yes, on request", "No, usually not until the loan is repaid"],
    answer: 1,
    why: "Money is normally tied up until the project exits, and exits can be late.",
  },
  {
    key: "platform",
    q: "Who sets the interest and holds the money?",
    options: [BRAND, "You and the operator agree terms privately, and money moves directly between you"],
    answer: 1,
    why: "We never set rates, hold or move money. Terms are agreed privately, with your own solicitor.",
  },
  {
    key: "spread",
    q: "Is it sensible to put money you might need soon into a single loan?",
    options: ["Yes", "No"],
    answer: 1,
    why: "Only lend money you can afford to lose and leave tied up. Many people spread money across several loans; get independent advice on what suits you.",
  },
  {
    key: "interest",
    q: "Is the interest you agree with an operator guaranteed?",
    options: ["Yes, it is fixed in the agreement", "No, the operator may pay late or not at all"],
    answer: 1,
    why: "A fixed rate is a promise, not a guarantee. If the project struggles, interest and capital can be paid late, in part or not at all.",
  },
] as const;

export type RiskAnswers = Partial<Record<(typeof RISK_QUESTIONS)[number]["key"], number>>;

/** Keys of questions answered wrongly or not at all. Empty means the visitor has shown they understand. */
export function riskMistakes(a: RiskAnswers): string[] {
  return RISK_QUESTIONS.filter((q) => a[q.key] !== q.answer).map((q) => q.key);
}

/* ------------------------------------------------------------------ */
/* Investor                                                             */
/* ------------------------------------------------------------------ */

export const INVESTOR_CATEGORIES = [
  { key: "hnw", label: "High net worth (self-declared)" },
  { key: "sophisticated", label: "Sophisticated investor (self-declared)" },
  { key: "restricted", label: "Restricted investor (self-declared)" },
  { key: "unsure", label: "Not sure yet" },
] as const;

export type InvestorState = {
  name: string;
  country: string;
  experience: "none" | "some" | "regular" | "";
  category: (typeof INVESTOR_CATEGORIES)[number]["key"] | "";
  strategies: string[];
  regions: string[];
  declaredBand: CapitalBand | "";
  durationMonths: [number, number];
  risk: RiskAnswers;
  identity?: IdentityResult;
  proofOfFunds?: { evidenced: CapitalBand; checkedOn: string };
  /** Investor chooses whether operators can find them (phase 4). Off by default. */
  discoverable: boolean;
};

export const EMPTY_INVESTOR: InvestorState = {
  name: "",
  country: "United Kingdom",
  experience: "",
  category: "",
  strategies: [],
  regions: [],
  declaredBand: "",
  durationMonths: [6, 18],
  risk: {},
  discoverable: false,
};

export function investorChecks(s: InvestorState): Check[] {
  const pof = s.proofOfFunds;
  const pofOk = pof && s.declaredBand ? proofOfFundsPasses(s.declaredBand, pof.evidenced) : false;
  return [
    {
      key: "identity",
      label: "Identity",
      state: !s.identity ? "not_started" : s.identity.outcome === "pass" ? "passed" : "attention",
      detail: s.identity?.outcome === "attention" ? "The photo ID and selfie did not match clearly. Staff will review it." : "Photo ID matched to a live selfie.",
      source: "Identity provider (simulated in the demonstration)",
      checkedOn: s.identity?.checkedOn,
      limit: "Confirms who you are. It says nothing about your finances.",
    },
    {
      key: "preferences",
      label: "Investment preferences",
      state: s.strategies.length && s.regions.length && s.declaredBand ? "declared" : "not_started",
      detail: "Strategies, regions, amount and duration you are interested in.",
      source: "You",
      limit: "Self-declared. Used to filter what you browse, never to decide what you can do.",
    },
    {
      key: "risk",
      label: "Risk understanding",
      state: Object.keys(s.risk).length === 0 ? "not_started" : riskMistakes(s.risk).length === 0 ? "declared" : "attention",
      detail: `You answered ${RISK_QUESTIONS.length} questions on capital at risk, FSCS, access to money, who sets terms, spreading risk and late payment.`,
      source: "You",
      limit: "Shows you read the key risks. It is not advice and not a suitability check.",
    },
    {
      key: "category",
      label: "Investor category",
      state: s.category ? "declared" : "not_started",
      detail: s.category ? `${INVESTOR_CATEGORIES.find((c) => c.key === s.category)!.label}.` : "Not declared yet.",
      source: "You",
      limit: "Self-declared and not assessed by us. Which categories can take part waits on specialist regulatory advice.",
    },
    {
      key: "proof-of-funds",
      label: "Proof of funds",
      state: !pof ? "not_started" : pofOk ? "passed" : "attention",
      detail: pofOk ? "Evidence reached the bottom of the range you declared." : pof ? "Evidence was below the range you declared. Lower the range or add evidence." : "Not checked yet.",
      source: "Specialist provider (simulated in the demonstration)",
      checkedOn: pof?.checkedOn,
      limit: "Shows funds on one date only. It is not a credit check and not proof the money is still there. Operators only ever see that this passed, never your documents, balances or amounts.",
    },
  ];
}

/** What an operator may see about an investor. Deliberately small: no name, documents, balances or amounts. */
export function investorAsSeenByOperator(s: InvestorState): { checksPassed: string[]; strategies: string[]; regions: string[]; durationMonths: [number, number] } | null {
  // Opt-in only: an investor who has not chosen to be found has no profile at all.
  if (!s.discoverable) return null;
  return {
    checksPassed: investorChecks(s)
      .filter((c) => c.state === "passed" && (c.key === "identity" || c.key === "proof-of-funds"))
      .map((c) => c.label),
    strategies: s.strategies,
    regions: s.regions,
    durationMonths: s.durationMonths,
  };
}

/* ------------------------------------------------------------------ */
/* Operator                                                             */
/* ------------------------------------------------------------------ */

export type TrackRecordEntry = { project: string; year: number; amountPounds: number; outcome: "repaid_on_time" | "repaid_late" | "running" | "defaulted" };

export type OperatorState = {
  name: string;
  companyNumber: string;
  /** Set once looked up. */
  company?: { number: string; checkedOn: string };
  yearsExperience: number;
  strategies: string[];
  projects: TrackRecordEntry[];
  /** Operator confirms they listed every loan, including bad outcomes. */
  completeDeclaration: boolean;
  identity?: IdentityResult;
  /** Date staff confirmed a possible director match against the register. */
  directorConfirmed?: string;
  references: { role: "Solicitor" | "Accountant" | "Previous investor"; name: string; contacted?: string; replied?: string }[];
};

export const EMPTY_OPERATOR: OperatorState = {
  name: "",
  companyNumber: "",
  yearsExperience: 0,
  strategies: [],
  projects: [],
  completeDeclaration: false,
  references: [
    { role: "Solicitor", name: "" },
    { role: "Accountant", name: "" },
  ],
};

/** Only fictional ZZ numbers are looked up in the demonstration. Real numbers are refused. */
export function lookupFixtureCompany(number: string): ChBundle | null | "not_fictional" {
  const n = number.trim().toUpperCase();
  if (!/^ZZ\d{6}$/.test(n)) return "not_fictional";
  return FIXTURE_COMPANIES[n] ?? null;
}

export function operatorChecks(s: OperatorState): Check[] {
  const bundle = s.company ? FIXTURE_COMPANIES[s.company.number] : undefined;
  const p = bundle?.profile;
  const active = p?.company_status === "active";
  const accountsLate = !!(p?.accounts?.overdue || p?.accounts?.next_accounts?.overdue);
  const director = bundle ? (bundle.officers.items ?? []).some((o) => isActiveDirector(o) && namesMatch(s.name, o.name)) : false;
  const insolvency = !!(p?.has_insolvency_history || bundle?.insolvency);
  const referencesDone = s.references.length >= 2 && s.references.every((r) => r.replied);
  return [
    {
      key: "identity",
      label: "Identity",
      state: !s.identity ? "not_started" : s.identity.outcome === "pass" ? "passed" : "attention",
      detail: s.identity?.outcome === "attention" ? "The photo ID and selfie did not match clearly. Staff will review it." : "Photo ID matched to a live selfie.",
      source: "Identity provider (simulated in the demonstration)",
      checkedOn: s.identity?.checkedOn,
      limit: "Confirms who you are. It says nothing about your finances or track record.",
    },
    {
      key: "companies-house",
      label: "Companies House",
      state: !bundle ? "not_started" : active && !accountsLate ? "passed" : "attention",
      detail: !bundle ? "Not looked up yet." : !active ? `The company is ${p?.company_status}.` : accountsLate ? "Accounts are overdue at Companies House." : "Active, with accounts filed on time.",
      source: "Companies House register (fictional records in the demonstration)",
      checkedOn: s.company?.checkedOn,
      limit: "Registry data only. Small company accounts are not audited.",
    },
    {
      key: "directors",
      label: "Directorship",
      state: !bundle ? "not_started" : director && s.directorConfirmed ? "passed" : "attention",
      detail: !bundle
        ? "Not checked yet."
        : !director
          ? "We could not match your name to a current director. Staff will review it."
          : s.directorConfirmed
            ? "Staff confirmed you are a current director of this company."
            : "Possible match for a current director, to be reviewed by staff.",
      source: "Companies House officers list",
      checkedOn: s.directorConfirmed ?? s.company?.checkedOn,
      limit: "Confirms a role on the register. It is not proof of identity on its own.",
    },
    {
      key: "insolvency",
      label: "Insolvency history",
      state: !bundle ? "not_started" : insolvency ? "attention" : "passed",
      detail: !bundle ? "Not checked yet." : insolvency ? "The company has insolvency history on the register." : "No insolvency history on the register for this company.",
      source: "Companies House register",
      checkedOn: s.company?.checkedOn,
      limit: "Covers this company only. It is not a credit check.",
    },
    {
      key: "track-record",
      label: "Track record",
      state: s.projects.length === 0 || !s.completeDeclaration ? "not_started" : "declared",
      detail: `${s.projects.length} ${s.projects.length === 1 ? "project" : "projects"} entered, all shown as self-reported until the investor on each loan confirms it.`,
      source: "You",
      limit: "Self-reported. Delays and defaults you enter stay on your record for good.",
    },
    {
      key: "references",
      label: "Professional references",
      state: referencesDone ? "passed" : s.references.some((r) => r.contacted) ? "pending" : "not_started",
      detail: referencesDone
        ? "Staff heard back from your solicitor and your accountant."
        : s.references.some((r) => r.contacted)
          ? "Staff have contacted your references and are waiting for replies."
          : "A solicitor and an accountant who know your work.",
      source: "Contacted by our staff (simulated in the demonstration)",
      checkedOn: s.references.find((r) => r.replied)?.replied ?? s.references.find((r) => r.contacted)?.contacted,
      limit: "References describe a working relationship. They are not endorsements by us.",
    },
  ];
}

/** Every check is either confirmed or, for the member's own answers, completed. */
export function allPassed(checks: Check[]): boolean {
  return checks.every((c) => c.state === "passed" || c.state === "declared");
}
