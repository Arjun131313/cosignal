import type { ListingAction, ListingFields, ListingStatus } from "./database.types";
import { draftProblems, EMPTY_DRAFT, type DraftProblem, type ListingDraft } from "./marketplace/listing-draft";
import type { Exit, PropertyType, Region, Security, Stage, Strategy } from "./marketplace/types";
import { PROPERTY_TYPES, REGIONS, SECURITY, STAGES, STRATEGIES } from "./marketplace/types";
import type { FieldErrors } from "./validation";

/**
 * Real listings, saved in the database (supabase/migrations/20261221000210).
 * The rules and the downside maths are the demonstration's own
 * (marketplace/listing-draft.ts), so both always agree. The database checks
 * everything again.
 */

export const LISTING_STATUS: Record<ListingStatus, { label: string; tone: "neutral" | "amber" | "signal"; note: string }> = {
  draft: { label: "Draft", tone: "neutral", note: "Only you can see this. Send it for checks when it is ready." },
  in_review: { label: "Being checked", tone: "amber", note: "Our staff are checking the listing before it is published. You can call it back to change something." },
  changes_requested: { label: "Changes needed", tone: "amber", note: "Our staff sent this back. Their reason is in the history below." },
  published: { label: "Published", tone: "neutral", note: "Staff have checked this listing. That is not an assessment of the project or its risk." },
  closed: { label: "Closed", tone: "neutral", note: "No longer shown. The record and its history are kept." },
};

export const canEdit = (s: ListingStatus) => s === "draft" || s === "changes_requested";

/** What an operator can do next with a listing, in the order the buttons appear. */
export function listingActions(s: ListingStatus): { action: ListingAction; label: string }[] {
  if (canEdit(s)) return [{ action: "submit", label: "Send for checks" }];
  if (s === "in_review") return [{ action: "recall", label: "Call back to edit" }];
  if (s === "published")
    return [
      { action: "take_down", label: "Take down to edit" },
      { action: "close", label: "Close for good" },
    ];
  return [];
}

export const isListingAction = (v: unknown): v is ListingAction => v === "submit" || v === "recall" || v === "take_down" || v === "close";

export function rowToDraft(r: ListingFields): ListingDraft {
  return {
    title: r.title,
    summary: r.summary,
    strategy: (r.strategy ?? "") as Strategy | "",
    propertyType: (r.property_type ?? "") as PropertyType | "",
    stage: r.stage as Stage,
    town: r.town,
    region: (r.region ?? "") as Region | "",
    purchasePrice: r.purchase_price,
    refurbBudget: r.works_budget,
    otherCosts: r.other_costs,
    gdv: r.finished_value,
    operatorContribution: r.operator_contribution,
    existingBorrowing: r.existing_borrowing,
    minimumParticipation: r.smallest_loan,
    durationMonths: r.duration_months,
    security: r.security as Security,
    exitRoute: r.exit_route as Exit["route"],
    refinanceLtv: Number(r.refinance_ltv),
  };
}

export function draftToRow(d: ListingDraft): ListingFields {
  return {
    title: d.title,
    summary: d.summary,
    strategy: d.strategy || null,
    property_type: d.propertyType || null,
    stage: d.stage,
    town: d.town,
    region: d.region || null,
    purchase_price: d.purchasePrice,
    works_budget: d.refurbBudget,
    other_costs: d.otherCosts,
    finished_value: d.gdv,
    operator_contribution: d.operatorContribution,
    existing_borrowing: d.existingBorrowing,
    smallest_loan: d.minimumParticipation,
    duration_months: d.durationMonths,
    security: d.security,
    exit_route: d.exitRoute,
    refinance_ltv: d.refinanceLtv,
  };
}

const MONEY_FIELDS = ["purchasePrice", "refurbBudget", "otherCosts", "gdv", "operatorContribution", "existingBorrowing", "minimumParticipation"] as const;

const pick = <T extends string>(v: string, options: readonly T[], fallback: T | ""): T | "" => ((options as readonly string[]).includes(v) ? (v as T) : fallback);

/**
 * Reads the listing form. A draft may be incomplete, so only values that could
 * not be stored at all are errors here; draftProblems() lists what is missing.
 */
export function parseListingForm(get: (name: string) => string): { draft: ListingDraft; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const number = (name: string, max: number): number => {
    const raw = get(name).replace(/[£,%\s]/g, "");
    if (raw === "") return 0;
    const n = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    if (Number.isNaN(n) || n > max) {
      errors[name] = [`Enter a whole number${max > 1000 ? " of pounds" : ""}, up to ${max.toLocaleString("en-GB")}.`];
      return 0;
    }
    return n;
  };
  const text = (name: string, max: number): string => {
    const v = get(name).trim();
    if (v.length > max) errors[name] = [`Use ${max.toLocaleString("en-GB")} characters or fewer.`];
    return v;
  };
  const money = Object.fromEntries(MONEY_FIELDS.map((f) => [f, number(f, f === "gdv" ? 500_000_000 : 100_000_000)])) as Record<(typeof MONEY_FIELDS)[number], number>;
  const draft: ListingDraft = {
    title: text("title", 120),
    summary: text("summary", 2000),
    strategy: pick(get("strategy"), STRATEGIES, ""),
    propertyType: pick(get("propertyType"), PROPERTY_TYPES, ""),
    stage: pick(get("stage"), STAGES, EMPTY_DRAFT.stage) as Stage,
    town: text("town", 80),
    region: pick(get("region"), REGIONS, ""),
    ...money,
    durationMonths: number("durationMonths", 120),
    security: pick(get("security"), SECURITY, EMPTY_DRAFT.security) as Security,
    exitRoute: get("exitRoute") === "Sale" ? "Sale" : "Refinance",
    refinanceLtv: number("refinanceLtv", 100) / 100,
  };
  return { draft, errors };
}

/** Problems keyed by form field, for the messages beside each box. "costs" shows on the operator's own money. */
export function problemsByField(problems: DraftProblem[]): FieldErrors {
  const out: Record<string, string[]> = {};
  for (const p of problems) (out[p.field === "costs" ? "operatorContribution" : p.field] ??= []).push(p.message);
  return out;
}

export const listingProblems = (r: ListingFields) => draftProblems(rowToDraft(r));

/** The part of a loan page a notification is about. The rest open on its overview. */
const LOAN_PART: Record<string, string> = {
  deal_update: "updates",
  repayment_plan: "repayment",
  ...Object.fromEntries(["due_90", "due_60", "due_30", "due_14", "due_7", "overdue"].map((k) => [`repayment_${k}`, "repayment"])),
  extension_asked: "repayment",
  extension_withdrawn: "repayment",
  extension_accepted: "repayment",
  extension_refused: "repayment",
  security_recorded: "terms",
  company_changed: "terms",
  loan_terms_changed: "terms",
};

/** Words and link for each in-app notification. Unknown kinds still show, without a link. */
export function describeNotification(kind: string, targetId: string | null): { text: string; href: string | null } {
  const listing = targetId ? `/app/listings/${targetId}` : null;
  const intro = targetId ? `/app/introductions/${targetId}` : null;
  const part = LOAN_PART[kind];
  const deal = targetId ? `/app/deals/${targetId}${part ? `#${part}` : ""}` : null;
  switch (kind) {
    case "listing_published":
      return { text: "Staff finished checking your listing and published it.", href: listing };
    case "listing_changes_requested":
      return { text: "Staff sent your listing back with changes to make.", href: listing };
    case "listing_removed":
      return { text: "Staff took your listing down after a report. Their reason is on the listing.", href: listing };
    case "new_match":
      return { text: "A new project fits some or all of what you look for. See what does and what does not. This is not a recommendation.", href: targetId && `/app/discover/${targetId}` };
    case "new_in_search":
      return { text: "A new project fits a search you saved.", href: "/app/saved#searches" };
    case "new_from_saved":
      return { text: "An operator you saved has published a new project.", href: targetId && `/app/discover/${targetId}` };
    case "new_details_saved":
      return { text: "A project you saved has been published again. Its details may have changed.", href: targetId && `/app/discover/${targetId}` };
    case "introduction_requested":
      return { text: "Someone has asked for an introduction. Read their note and answer.", href: intro };
    case "introduction_accepted":
      return { text: "Your introduction was accepted. You can now message each other.", href: intro };
    case "introduction_declined":
      return { text: "An introduction you asked for was declined.", href: intro };
    case "introduction_withdrawn":
      return { text: "An introduction was withdrawn before you answered.", href: intro };
    case "introduction_ended":
      return { text: "The other side ended an introduction.", href: intro };
    case "introduction_ended_by_staff":
      return { text: "Staff ended an introduction after a report.", href: intro };
    case "introduction_message":
      return { text: "You have a new message.", href: intro };
    case "introduction_question":
      return { text: "You have been asked something before your request is answered.", href: intro };
    case "introduction_stage":
      return { text: "The other side updated where an introduction has got to.", href: intro && `${intro}#progress` };
    case "introduction_meeting":
      return { text: "There is news about a meeting or viewing.", href: intro && `${intro}#meetings` };
    case "introduction_documents":
      return { text: "Something changed in a document room you can open.", href: intro && `${intro}#papers` };
    case "message_removed":
      return { text: "Staff removed one of your messages after a report.", href: intro };
    case "application_information":
      return { text: "We need something from you before we can finish your checks.", href: "/app/verification" };
    case "application_approved":
      return { text: "Your application was approved.", href: "/app/verification" };
    case "application_refused":
      return { text: "We have decided your application. Read our reason, and what you can do next.", href: "/app/verification" };
    case "application_restricted":
      return { text: "Your membership has been restricted. Read our reason, and what you can do next.", href: "/app/verification" };
    case "application_renewed":
      return { text: "Your checks have been renewed.", href: "/app/verification" };
    case "application_expiring":
      return { text: "One of your checks runs out soon, or has run out. Renew it to keep discovering new people.", href: "/app/verification" };
    case "application_check_needed":
      return { text: "You changed something we had checked, so that check has to be done again.", href: "/app/verification" };
    case "deal_update":
      return { text: "There is a progress update on one of your loans.", href: deal };
    case "monthly_drafts":
      return { text: "Your monthly updates are ready to check and send.", href: "/app/monthly-updates" };
    case "repayment_plan":
      return { text: "The operator updated their plan for repaying one of your loans.", href: deal };
    case "extension_asked":
      return { text: "The operator has asked for more time to repay one of your loans. You can accept or refuse.", href: deal };
    case "extension_withdrawn":
      return { text: "The operator withdrew a request for more time on one of your loans.", href: deal };
    case "extension_accepted":
      return { text: "The lender accepted your request for more time on one of your loans.", href: deal };
    case "extension_refused":
      return { text: "The lender refused your request for more time on one of your loans.", href: deal };
    case "security_recorded":
      return { text: "The other side recorded what secures one of your loans. Check it matches yours.", href: deal };
    case "company_changed":
      return { text: "Something changed with a company linked to the operator on one of your loans. It may not be the borrower. See what changed.", href: deal };
    case "my_company_changed":
      return { text: "Your company's Companies House record changed. People who have lent to you can see this too.", href: "/app/company" };
    case "review_waiting":
      return { text: "The other side reviewed a loan you both confirmed as repaid. You can read it once you have written yours, or after 30 days.", href: deal };
    case "review_received":
      return { text: "The other side reviewed one of your loans. You can read it now, and reply once.", href: deal };
    case "other_side_paused":
      return { text: "Our staff paused the account of the other side of one of your loans. Your record stays.", href: deal };
    case "other_side_back":
      return { text: "The other side of one of your loans can use their account again.", href: deal };
    case "wording_removed":
      return { text: "Staff removed some wording on one of your loans after a report.", href: deal };
    case "loan_joined":
      return { text: "The other side joined your loan record. You can both confirm steps now.", href: deal };
    case "loan_step_confirm":
      return { text: "The other side confirmed a step on one of your loans.", href: deal };
    case "loan_step_dispute":
      return { text: "The other side disputed a step on one of your loans.", href: deal };
    case "loan_step_delay":
      return { text: "The other side reported a delay on one of your loans.", href: deal };
    case "loan_step_evidence":
      return { text: "The other side described evidence for a step on one of your loans.", href: deal };
    case "loan_step_cancel":
      return { text: "The other side asked to cancel a step on one of your loans.", href: deal };
    case "loan_step_seen":
      return { text: "The other side has seen a step you confirmed on one of your loans. They have not agreed it yet.", href: deal };
    case "loan_step_more_evidence":
      return { text: "The other side needs more evidence for a step you confirmed on one of your loans.", href: deal };
    case "repayment_due_90":
      return { text: "One of your loans is due to be repaid within 90 days.", href: deal };
    case "repayment_due_60":
      return { text: "One of your loans is due to be repaid within 60 days.", href: deal };
    case "repayment_due_30":
      return { text: "One of your loans is due to be repaid within 30 days.", href: deal };
    case "repayment_due_14":
      return { text: "One of your loans is due to be repaid within 14 days.", href: deal };
    case "repayment_due_7":
      return { text: "One of your loans is due to be repaid within 7 days.", href: deal };
    case "repayment_overdue":
      return { text: "The due date on one of your loans has passed, and you have not both confirmed that it was repaid.", href: deal };
    case "loan_name_changed":
      return { text: "The other side of one of your loans changed the name on their account.", href: deal };
    case "loan_terms_changed":
      return { text: "The other side corrected their record of the terms on one of your loans.", href: deal };
    case "loan_message":
      return { text: "You have a new message about one of your loans.", href: deal && `${deal}/messages` };
    case "loan_message_removed":
      return { text: "Staff removed one of your messages about a loan after a report.", href: deal && `${deal}/messages` };
    case "project_wording_removed":
      return { text: "Staff removed the wording and photos on one of your past projects after a report. The facts and figures stay.", href: targetId ? `/app/projects/${targetId}` : null };
    case "profile_wording_removed":
      return { text: "Staff removed the pictures and the “About you” words on your profile after a report. You can add new ones.", href: "/app/profile" };
    case "account_closed":
      return { text: "The other side of one of your loans closed their account. The loan record stays.", href: deal };
    case "company_letter_posted":
      return { text: "We are posting a letter with a code to your company's registered office. Enter the code when it arrives.", href: "/app/company" };
    case "company_letter_refused":
      return { text: "We could not finish the letter to your company's registered office. The reason is on your business page.", href: "/app/company" };
    case "company_unlinked":
      return { text: "Our staff removed a company from your account. If you think this is wrong, write to us.", href: "/app/help" };
    case "help_answered":
      return { text: "Our staff answered a question or complaint you sent.", href: "/app/help" };
    case "sign_in_new_device":
      return { text: "Somebody signed in to your account from a kind of device we had not seen in the last 90 days. If it was not you, sign it out and change your password.", href: "/app/account/security" };
    case "sign_in_unfinished":
      return { text: "Somebody entered your password but did not finish signing in here. If it was not you, change your password now.", href: "/app/account/security" };
    case "membership_started":
      return { text: "Your membership has started.", href: "/app/account/membership" };
    case "membership_payment_failed":
      return { text: "A payment for your membership did not go through. See what to do.", href: "/app/account/membership" };
    case "membership_ended":
      return { text: "Your membership has ended. Your loan records and track record stay.", href: "/app/account/membership" };
    case "two_step_reset":
      return { text: "The authenticator app on your account was removed so you could set up a new one. If this was not you, change your password and tell us.", href: "/app/account/security" };
    case "suspension_lifted":
      return { text: "Your account is open again.", href: null };
    case "report_answered":
      return { text: "Staff have looked at something you reported.", href: null };
    default:
      return { text: "Something on your account was updated.", href: null };
  }
}
