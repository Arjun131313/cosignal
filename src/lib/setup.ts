import type { ListingStatus, DealStatus, MemberRole } from "./database.types";

/**
 * What a new member does after signing up, and what they need for it. One list
 * for the "Getting started" page and the dashboard, so the two always agree.
 * Pure: the facts are read in setup-facts.ts.
 */

export type SetupFacts = {
  roles: readonly MemberRole[];
  twoStepOn: boolean;
  country: string | null;
  location: string | null;
  bio: string | null;
  companyChecked: boolean;
  /** A sole trader or partnership has said so. They have no company to check. */
  noCompanyToCheck: boolean;
  projectsAdded: number;
  questionsAnswered: boolean;
  dealStatuses: readonly DealStatus[];
  listingStatuses: readonly ListingStatus[];
  preferencesSaved: boolean;
  /** Applying is switched off until the privacy notice is published. */
  checksOpen: boolean;
  /** Every role that is checked has an application with us or approved. */
  applied: boolean;
};

export type SetupStep = {
  key: "two-step" | "company" | "profile" | "questions" | "loan" | "projects" | "listing" | "preferences" | "checks";
  title: string;
  why: string;
  /** What to have to hand before starting. */
  need: string;
  href: string;
  action: string;
  done: boolean;
  optional: boolean;
};

export const START_PATH = "/app/start";

/** The honest answer to "what do I upload?", for each side. */
export const UPLOADS = {
  investor: "Nothing. You do not upload any documents.",
  operator: "Nothing to get started. You can add photos to your profile, past projects and listings, and PDFs about the property, such as a valuation or planning papers, to a listing.",
  builder: "Nothing. You do not upload any documents.",
} satisfies Record<MemberRole, string>;

export const NOT_ASKED = ["A copy of your passport or driving licence", "Bank statements", "Bank account or card details"] as const;

export const NOT_ASKED_NOTE =
  "Investors and operators are checked before they can discover anyone new, and investors show proof of funds. You show these on a video call, or to a specialist provider once we have chosen one. Please do not send us copies.";

const filled = (v: string | null) => Boolean(v?.trim());

export function setupSteps(f: SetupFacts): SetupStep[] {
  const operator = f.roles.includes("operator");
  const investor = f.roles.includes("investor");
  const steps: SetupStep[] = [];

  steps.push({
    key: "two-step",
    title: "Set up two-step sign-in",
    why: operator ? "Operators need it before anything else opens, because other people rely on your record." : "A second lock on your account, as well as your password.",
    need: "Your phone, with an authenticator app such as Google Authenticator or Microsoft Authenticator.",
    href: `/app/account/security?next=${encodeURIComponent(START_PATH)}`,
    action: "Set up",
    done: f.twoStepOn,
    optional: !operator,
  });
  if (operator) {
    steps.push({
      key: "company",
      title: "Tell us about your business",
      why: "Limited company, partnership or sole trader. We read a company's public record at Companies House. Members see a summary on your operator profile.",
      need: "Your 8-character company number or, if you have no company, your trading name, business address and the year you started.",
      href: "/app/company",
      action: "Add business",
      done: f.companyChecked || f.noCompanyToCheck,
      optional: false,
    });
    steps.push({
      key: "profile",
      title: "Introduce yourself",
      why: "Signed-in members see your name, town and introduction on your operator profile.",
      need: "Your country, your town or city, and a few sentences about the projects you run.",
      href: "/app/profile",
      action: "Fill in profile",
      done: filled(f.country) && filled(f.location) && filled(f.bio),
      optional: false,
    });
  }
  if (investor) {
    steps.push({
      key: "questions",
      title: "Answer a few questions about you",
      why: "Your experience, investor category, how much you might lend, and whether you know the main risks. Operators never see your answers.",
      need: "About five minutes. Nothing to upload.",
      href: "/app/questions",
      action: "Answer",
      done: f.questionsAnswered,
      optional: false,
    });
  }
  if (operator || investor) {
    steps.push({
      key: "loan",
      title: operator && !investor ? "Record a loan you already have" : "Record or join your first loan",
      why:
        operator && !investor
          ? "Your track record is built only from loans. You get a code to send to the investor. The loan counts as confirmed by both once they join, enter the same terms, and you both confirm the funds were transferred."
          : "If the other side sent you a code, join their record. If not, start one and send them the code. You each enter the terms yourselves, and each see the other's name.",
      need: "The amount, interest rate, length and start date you agreed. We do not need the agreement itself.",
      href: "/app/deals/new",
      action: "Record a loan",
      done: f.dealStatuses.some((s) => s !== "withdrawn"),
      optional: false,
    });
  }
  if (operator) {
    steps.push({
      key: "projects",
      title: "Add your past projects",
      why: "Projects you have finished, including any that went badly. They are shown as self-reported and kept apart from your loan track record.",
      need: "Dates, costs, and the sale price or refinance value. You can add photos of the building.",
      href: "/app/projects",
      action: "Add a project",
      done: f.projectsAdded > 0,
      optional: true,
    });
    steps.push({
      key: "listing",
      title: "Write a listing for a development",
      why: "Our staff check the wording and figures before it is published, not whether the project is a good one. Investors cannot see listings yet, so there is no rush.",
      need: "Your costs, expected finished value and how investors would be repaid. You can add PDFs about the property.",
      href: "/app/listings",
      action: "Write a listing",
      done: f.listingStatuses.some((s) => s === "in_review" || s === "published" || s === "closed"),
      optional: true,
    });
  }
  if (investor) {
    steps.push({
      key: "preferences",
      title: "Say what you look for",
      why: "The kinds of project, regions and loan lengths that suit you. Introductions are not open yet, so nobody will contact you.",
      need: "Nothing. You also choose here whether operators can find you, and it is off unless you turn it on.",
      href: "/app/preferences",
      action: "Choose",
      done: f.preferencesSaved,
      optional: true,
    });
  }
  if (f.checksOpen && (operator || investor)) {
    steps.push({
      key: "checks",
      title: "Apply to be approved",
      why: "Investors and operators both have to be approved before either can discover the other. Your own loan records work without it.",
      need: investor ? "Your legal name, phone number and home address. Later, a video call with photo identification and proof of funds." : "Your legal name, phone number and home address. Later, a video call with photo identification.",
      href: "/app/verification",
      action: "Apply",
      done: f.applied,
      optional: false,
    });
  }
  // Steps to do come first; optional ones follow, each in the order above.
  return [...steps.filter((s) => !s.optional), ...steps.filter((s) => s.optional)];
}

export function setupProgress(steps: readonly SetupStep[]) {
  const needed = steps.filter((s) => !s.optional);
  const done = needed.filter((s) => s.done).length;
  return { needed: needed.length, done, left: needed.length - done, next: needed.find((s) => !s.done) ?? null };
}
