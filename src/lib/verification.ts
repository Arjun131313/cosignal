import type { ApplicationStatus, CheckKind, CheckMethod, CheckState, MemberApplicationRow } from "./database.types";
import { formatDate } from "./format";

/** Words for applications and checks, shared by the member's page, the staff page and the public explanation. Pure. */

export const VERIFICATION_PATH = "/app/verification";
export type ApplicantRole = "investor" | "operator";

export const CHECKS: Record<CheckKind, { label: string; why: string; limit: string }> = {
  email: { label: "Email address", why: "You open the link we send to it.", limit: "Shows the address works, not who uses it." },
  risk: { label: "Risk questions", why: "You answer the questions about what can go wrong with a property loan.", limit: "Shows you read them. It is not advice, and does not mean a loan suits you." },
  phone: { label: "Phone number", why: "We call the number you gave.", limit: "Shows the number reaches you on that day." },
  identity: { label: "Identity", why: "You show photo identification, and we match it to your legal name and face.", limit: "Shows your identification matched you on the day. It says nothing about your money or your record." },
  residency: { label: "Where you live", why: "You show proof of your home address. Which rules apply depends on your country.", limit: "Shows the address on the day we looked." },
  proof_of_funds: { label: "Proof of funds", why: "You show that you have the money you say you might lend, in your name or your company's.", limit: "Shows the money was there on that day. It is not a promise to lend and not a check on where it came from." },
  eligibility: { label: "Whether we can accept you", why: "We check your country and investor category against the rules we have to follow.", limit: "Our decision on membership. It is not financial or legal advice." },
  business: { label: "Business", why: "We read the public record of your company, or evidence that you trade if you have none.", limit: "Not an audit or a credit check. Public records can be out of date." },
  authority: { label: "Your authority to act", why: "We check that you run the business, or that it has given you permission to act for it.", limit: "Shows your role on the day we looked." },
  experience: { label: "Past projects", why: "We ask about projects you have finished and look at public records for some of them.", limit: "Shows what we found on the day. It is not a check of costs or profit, and does not show how a new project will go." },
};

/** What each side is checked for, in order. A database test keeps the rules themselves; a unit test keeps this list the same length. */
export const ROLE_CHECKS: Record<ApplicantRole, readonly CheckKind[]> = {
  investor: ["email", "risk", "phone", "identity", "residency", "proof_of_funds", "eligibility"],
  operator: ["email", "phone", "identity", "business", "authority", "experience"],
};

export const METHODS: Record<CheckMethod, string> = {
  automatic: "from your account",
  provider: "by a specialist provider",
  video_call: "on a video call",
  phone_call: "on a phone call",
  public_register: "from a public register",
  test: "as a test, with made-up details",
};

export const CHECK_STATES: Record<CheckState, string> = { needed: "Not done yet", passed: "Passed", not_passed: "Not passed", expired: "Out of date" };

type Tone = "good" | "wait" | "act" | "bad";
export const STATUSES: Record<ApplicationStatus, { label: string; text: string; tone: Tone }> = {
  email_needed: { label: "Confirm your email", text: "Open the link we sent to your email address. Everything else follows from there.", tone: "act" },
  onboarding_incomplete: { label: "Not finished", text: "A few details are missing. Your answers are saved as you go, so you can stop and come back.", tone: "act" },
  not_started: { label: "Ready to send", text: "We have what we need to start. Read what we check, then send your application.", tone: "act" },
  submitted: { label: "Sent", text: "We have your application and will pick it up in turn.", tone: "wait" },
  under_review: { label: "Being checked", text: "Our staff are working through your checks. We will ask here if we need anything.", tone: "wait" },
  evidence_requested: { label: "We need something from you", text: "Read our note below and answer it. Do not send documents or bank details in your answer.", tone: "act" },
  evidence_submitted: { label: "Answer received", text: "Thank you. We will carry on with your checks.", tone: "wait" },
  recommended: { label: "Waiting for a second person", text: "One member of staff has recommended approval. A different one decides.", tone: "wait" },
  approved: { label: "Approved", text: "You are an approved member.", tone: "good" },
  expiring: { label: "Approved, renewal due soon", text: "One of your checks runs out within 30 days. Renew it now and nothing is interrupted.", tone: "act" },
  expired: { label: "A check needs doing again", text: "You cannot discover new people until it is done. Your loans, messages and records are not affected.", tone: "act" },
  unsuccessful: { label: "Not approved", text: "We could not approve this application. Our reason is below, and you can ask for a different person to look again.", tone: "bad" },
  restricted: { label: "Restricted", text: "You cannot discover new people for now. Your loans, messages and records are not affected.", tone: "bad" },
  appealed: { label: "Being looked at again", text: "Someone who did not make the first decision will look at it.", tone: "wait" },
  withdrawn: { label: "Withdrawn", text: "You took this application back. You can send a new one at any time.", tone: "act" },
  suspended: { label: "Suspended", text: "Your account is suspended. Contact support.", tone: "bad" },
  closed: { label: "Closed", text: "This account is closed.", tone: "bad" },
};

/** Where to fill in each thing that is still missing. */
export const GAPS: Record<string, { label: string; href: string }> = {
  email: { label: "Confirm your email address", href: "/app/profile" },
  details: { label: "Add your legal name, phone number and address", href: `${VERIFICATION_PATH}#details` },
  questions: { label: "Answer the questions about you and the risks", href: "/app/questions" },
  preferences: { label: "Say what you look for", href: "/app/preferences" },
  business: { label: "Tell us about your business", href: "/app/company" },
  profile: { label: "Write a short introduction and add your town", href: "/app/profile" },
};

const EVENTS: Record<string, string> = {
  submitted: "You sent your application",
  renewal_asked: "You asked to renew your checks",
  answered: "You answered",
  withdrawn: "You withdrew it",
  appealed: "You asked us to look again",
  asked: "We asked you for something",
  check_passed: "A check was passed",
  check_not_passed: "A check was not passed",
  check_needed_again: "A check has to be done again",
  refused: "We did not approve it",
  restricted: "We restricted your membership",
  you_were_approved: "You were approved",
  staff_note: "Staff note",
  recommended: "Recommended for approval",
  approved: "Approved",
};
/** The staff page shows the same events, so it turns "You" round. */
export function eventLabel(kind: string, forStaff = false): string {
  const words = EVENTS[kind] ?? kind.replace(/_/g, " ");
  if (!forStaff) return words;
  return words.replace(/^You were/, "Member told they were").replace(/^You /, "Member ").replace(/ your /g, " their ").replace(/^We asked you/, "Asked the member").replace(/^We /, "Staff ");
}

/** What a member can do about an application right now. The database decides again. */
export function applicationActions(a: Pick<MemberApplicationRow, "status" | "gaps" | "renewal_at" | "ends_at" | "reason">, now: Date) {
  const s = a.status;
  const soon = Boolean(a.ends_at && new Date(a.ends_at).getTime() < now.getTime() + 60 * 86_400_000);
  return {
    send: (s === "not_started" || s === "withdrawn") && a.gaps.length === 0,
    renew: !a.renewal_at && a.gaps.length === 0 && (s === "expiring" || s === "expired" || (s === "approved" && soon)),
    reply: s === "evidence_requested",
    // A failed check restricts someone by itself, with no decision to appeal yet.
    appeal: s === "unsuccessful" || (s === "restricted" && Boolean(a.reason)),
    withdraw: ["submitted", "under_review", "evidence_requested", "evidence_submitted"].includes(s),
  };
}

export function checkSummary(c: { state: CheckState; method: CheckMethod | null; checked_at: string | null; expires_at: string | null }): string {
  if (c.state === "needed" || !c.checked_at) return CHECK_STATES.needed;
  const how = c.method ? ` ${METHODS[c.method]}` : "";
  const until = c.expires_at ? (c.state === "expired" ? ` It ran out on ${formatDate(c.expires_at)}.` : c.state === "passed" ? ` Counts until ${formatDate(c.expires_at)}.` : "") : "";
  return `Checked${how} on ${formatDate(c.checked_at)}.${until}`;
}

/** Whether an application is waiting for our staff rather than for the member. */
export const needsStaff = (a: { status: ApplicationStatus; renewal_at: string | null }) => ["submitted", "under_review", "evidence_submitted", "recommended", "appealed"].includes(a.status) || Boolean(a.renewal_at);
