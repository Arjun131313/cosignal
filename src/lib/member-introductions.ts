import { icsText } from "./repayments";
import type { ContactRow, ContactStage, DealParty, FileReviewState, IntroductionAction, IntroductionEventRow, InvestorPreferencesFields, IntroductionStatus, MeetingRow, MyIntroductionRow, RoomFileRow, SharedDetails } from "./database.types";
import { BRAND } from "./brand";
import { WISHES } from "./discover";
import { PROPERTY_TYPES, REGIONS, SECURITY, STRATEGIES } from "./marketplace/types";
import type { FieldErrors } from "./validation";
import { formatDate } from "./format";

/**
 * Real introductions, saved in the database (supabase/migrations/20261221000230).
 * The browser-only demonstration is src/lib/introductions. The database makes
 * every decision again; this file holds the words and the form reading.
 */

const them: Record<DealParty, string> = { investor: "the operator", operator: "the investor" };

type Intro = Pick<MyIntroductionRow, "side" | "started_by" | "status">;

export const INTRO_STATUS: Record<IntroductionStatus, { label: string; tone: "neutral" | "amber" | "signal" }> = {
  requested: { label: "Waiting for an answer", tone: "amber" },
  accepted: { label: "Accepted by both", tone: "signal" },
  declined: { label: "Declined", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
  ended: { label: "Ended", tone: "neutral" },
};

export const iAsked = (i: Intro) => i.side === i.started_by;

export function introNote(i: Intro): string {
  const other = them[i.side];
  switch (i.status) {
    case "requested":
      return iAsked(i) ? `You asked. They may ask you something first. Messages open fully if ${other} accepts.` : `${other === "the operator" ? "The operator" : "An investor"} asked to be introduced. There is no obligation to accept.`;
    case "accepted":
      return "Both of you accepted, so you can message each other and use the document room.";
    case "declined":
      return iAsked(i) ? `Declined by ${other}. You cannot ask again about this development.` : "You declined this introduction.";
    case "withdrawn":
      return iAsked(i) ? "You withdrew this before it was answered." : "Withdrawn before you answered.";
    case "ended":
      return "This introduction has ended. The messages stay readable, and the document room is closed.";
  }
}

/** Buttons this side can use now. The side that asked can never accept. */
export function introActions(i: Intro): { action: IntroductionAction; label: string }[] {
  if (i.status === "accepted") return [{ action: "end", label: "End this introduction" }];
  if (i.status !== "requested") return [];
  return iAsked(i)
    ? [{ action: "withdraw", label: "Withdraw" }]
    : [
        { action: "accept", label: "Accept" },
        { action: "decline", label: "Decline" },
      ];
}

export const isIntroAction = (v: unknown): v is IntroductionAction => v === "accept" || v === "decline" || v === "withdraw" || v === "end";

/** An investor's name reaches an operator only after acceptance; until then they are a reference. */
export const otherLabel = (i: Pick<MyIntroductionRow, "side" | "other_name" | "investor_ref">) => i.other_name ?? (i.side === "operator" ? `Investor ${i.investor_ref}` : "The operator");

/** Where it has got to, in the words both sides see. Agreed counts only when both say so. */
export function introStage(i: Pick<MyIntroductionRow, "side" | "started_by" | "status" | "stage" | "i_agreed" | "they_agreed" | "question_open">): { label: string; tone: "neutral" | "amber" | "signal" } {
  if (i.status === "requested") {
    if (i.question_open) return { label: "More information wanted", tone: "amber" };
    return iAsked(i) ? { label: "Waiting for an answer", tone: "amber" } : { label: "Waiting for your answer", tone: "amber" };
  }
  if (i.status !== "accepted") return i.i_agreed && i.they_agreed && i.status === "ended" ? { label: "Closed after agreeing", tone: "neutral" } : INTRO_STATUS[i.status];
  if (i.i_agreed && i.they_agreed) return { label: "Both say terms agreed", tone: "signal" };
  if (i.i_agreed || i.they_agreed) return { label: i.i_agreed ? "You say terms agreed" : "They say terms agreed", tone: "amber" };
  return { new: { label: "Accepted", tone: "signal" as const }, discussion: { label: "In discussion", tone: "neutral" as const }, diligence: { label: "Due diligence", tone: "neutral" as const }, paused: { label: "Paused", tone: "neutral" as const } }[i.stage];
}

export const STAGES = [
  { key: "discussion", label: "In discussion" },
  { key: "diligence", label: "Due diligence" },
  { key: "paused", label: "Paused" },
] as const;

/** One line of the history, from this side's point of view. */
export function introEvent(e: Pick<IntroductionEventRow, "side" | "kind">, mySide: DealParty): string {
  const mine = e.side === mySide;
  const who = e.side === "staff" ? "Our staff" : mine ? "You" : mySide === "investor" ? "The operator" : "The investor";
  const words: Record<IntroductionEventRow["kind"], string> = {
    requested: "asked for an introduction",
    accepted: "accepted",
    declined: "declined",
    withdrawn: "withdrew the request",
    ended: "ended the introduction",
    new: "started again",
    discussion: "moved it to in discussion",
    diligence: "moved it to due diligence",
    paused: "paused it",
    agreed: `said terms were agreed outside ${BRAND}`,
    not_agreed: "took back that terms were agreed",
  };
  return `${who} ${words[e.kind]}`;
}

/** What an investor can choose to show with a request. Never an amount. */
export const SHARE = [
  { key: "strategies", label: "Kinds of project I look for" },
  { key: "property_types", label: "Property types I look for" },
  { key: "regions", label: "Areas I look in" },
  { key: "months", label: "How long I would lend for" },
  { key: "security", label: "Security I ask for" },
] as const;
type ShareSource = Pick<InvestorPreferencesFields, "strategies" | "property_types" | "regions" | "security" | "months_min" | "months_max">;

/** The exact words an operator would read, or null when there is nothing saved to show. */
export function shareValue(key: (typeof SHARE)[number]["key"], p: ShareSource | null): string | null {
  if (!p) return null;
  if (key === "months") return `${p.months_min} to ${p.months_max} months`;
  return p[key].join(", ") || null;
}
export function sharedLines(d: SharedDetails | null): { label: string; value: string }[] {
  if (!d) return [];
  const rows: [string, string | undefined][] = [
    ["Kinds of project", d.strategies?.join(", ")],
    ["Property types", d.property_types?.join(", ")],
    ["Areas", d.regions?.join(", ")],
    ["Loan length", d.months && `${d.months[0]} to ${d.months[1]} months`],
    ["Security they ask for", d.security?.join(", ")],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

export const MEETING_KIND: Record<MeetingRow["kind"], string> = { call: "Phone call", video: "Video call", meeting: "Meeting", viewing: "Viewing of the property" };
export function meetingStatus(m: Pick<MeetingRow, "status" | "proposed_by" | "starts_at">, mySide: DealParty, now = new Date()): string {
  const past = new Date(m.starts_at) < now;
  if (m.status === "accepted") return past ? "This was arranged" : "Agreed by both";
  if (m.status === "proposed") return past ? "Never answered" : m.proposed_by === mySide ? "Waiting for them" : "Waiting for you";
  return m.status === "declined" ? "Declined" : "Cancelled";
}

/** One agreed call, meeting or viewing as a calendar file. We add no name, because the member's own calendar may be shared, but the place is whatever the two sides typed. */
export function meetingCalendar(m: Pick<MeetingRow, "id" | "kind" | "starts_at" | "minutes" | "place">, brand: string, link: string, now: Date): string {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(m.starts_at);
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${brand}//Meetings//EN`, "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${m.id}@${brand.toLowerCase()}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(new Date(start.getTime() + m.minutes * 60_000))}`,
    `SUMMARY:${icsText(`${MEETING_KIND[m.kind]} (${brand})`)}`,
    ...(m.place ? [`LOCATION:${icsText(m.place)}`] : []),
    `DESCRIPTION:${icsText(`Arranged on ${brand}. If it is changed or cancelled there, this entry stays the same. ${link}`)}`,
    "END:VEVENT", "END:VCALENDAR", "",
  ];
  return lines.join("\r\n");
}

/** "2027-03-03T14:05" typed as UK time, as an exact moment. Null when it is not a real date. */
export function ukMoment(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const asUtc = new Date(`${value}:00Z`);
  if (Number.isNaN(asUtc.getTime())) return null;
  const shown = (d: Date) => new Date(`${d.toLocaleString("sv-SE", { timeZone: "Europe/London" }).replace(" ", "T")}Z`).getTime();
  // Off by the summer hour when British Summer Time is on.
  return new Date(asUtc.getTime() - (shown(asUtc) - asUtc.getTime())).toISOString();
}

export const FILE_KINDS = [
  "Company information",
  "Valuation",
  "Title",
  "Planning",
  "Building regulations",
  "Development appraisal",
  "Costs",
  "Schedule of works",
  "Contractor quotes",
  "Construction contract",
  "Insurance",
  "Licences",
  "Rental evidence",
  "Comparable sales",
  "Exit evidence",
  "Proposed security",
  "Past project evidence",
  "Other",
] as const;
/** ", from Example Surveyors, dated 3 March 2027, runs out 3 June 2027": what the operator says about a paper. */
export function paperDetails(f: Pick<RoomFileRow, "made_by" | "dated_on" | "expires_on">): string {
  return [f.made_by && `, from ${f.made_by}`, f.dated_on && `, dated ${formatDate(f.dated_on)}`, f.expires_on && `, runs out ${formatDate(f.expires_on)}`].filter(Boolean).join("");
}

/** What a lender would usually ask to read. A gap is shown to both sides; it is not a fault. */
export const USUAL_PAPERS = ["Valuation", "Title", "Planning", "Costs", "Insurance", "Exit evidence", "Proposed security"] as const;
export const missingPapers = (files: Pick<RoomFileRow, "kind" | "replaced">[]) => USUAL_PAPERS.filter((k) => !files.some((f) => f.kind === k && !f.replaced));

export const REVIEW_STATE: Record<FileReviewState, { label: string; explain: string }> = {
  reviewed: { label: "You read it", explain: "I have read it" },
  source_matched: { label: "You matched the source", explain: "I checked with whoever produced it that it is theirs" },
  contents_reviewed: { label: "You went through it", explain: "I, or my adviser, went through what it says" },
};

/** One status for a paper. Opening it never counts as reviewing it. */
export function paperStatus(f: Pick<RoomFileRow, "replaced" | "expires_on" | "open_to_investor" | "question_open" | "my_state" | "last_opened_at">, side: DealParty, today: string): { label: string; tone: "neutral" | "amber" } {
  if (f.replaced) return { label: "Replaced by a newer one", tone: "neutral" };
  if (f.expires_on && f.expires_on < today) return { label: `Ran out on ${formatDate(f.expires_on)}`, tone: "amber" };
  if (!f.open_to_investor) return { label: side === "investor" ? "Ask the operator to open it" : "Closed to this investor", tone: "neutral" };
  if (f.question_open) return { label: "Question waiting", tone: "amber" };
  if (f.my_state) return { label: REVIEW_STATE[f.my_state].label, tone: "neutral" };
  return { label: f.last_opened_at ? "Opened" : "Not opened yet", tone: "neutral" };
}

// ---- The operator's own list of investors ----
export const CONTACT_STAGE: Record<ContactStage, string> = {
  new: "New introduction",
  contacted: "Contacted",
  meeting: "Meeting arranged",
  diligence: "Due diligence",
  discussion: "In discussion",
  existing: "Existing investor",
  previous: "Previous investor",
  later: "Follow up later",
  closed: "Closed",
};
export const isContactStage = (v: unknown): v is ContactStage => typeof v === "string" && Object.hasOwn(CONTACT_STAGE, v);

export function filterContacts(rows: ContactRow[], f: { q?: string; stage?: string; tag?: string }): ContactRow[] {
  const q = (f.q ?? "").trim().toLowerCase();
  return rows.filter(
    (c) => (!f.stage || c.stage === f.stage) && (!f.tag || c.tags.includes(f.tag)) && (!q || [c.label, ...c.tags, ...c.developments].some((x) => x.toLowerCase().includes(q))),
  );
}

/** The operator's own figures. The usual time to answer needs three answers, so one slow week does not become a label. */
export function relationshipFigures(intros: Pick<MyIntroductionRow, "side" | "started_by" | "status" | "created_at" | "accepted_at" | "closed_at">[], contacts: Pick<ContactRow, "loan_ids">[]) {
  const mine = intros.filter((i) => i.side === "operator");
  const asked = mine.filter((i) => i.started_by === "investor");
  const hours = asked
    .flatMap((i) => {
      const answered = i.accepted_at ?? (i.status === "declined" ? i.closed_at : null);
      return answered ? [(new Date(answered).getTime() - new Date(i.created_at).getTime()) / 3_600_000] : [];
    })
    .sort((a, b) => a - b);
  const middle = hours.length >= 3 ? hours[Math.floor(hours.length / 2)] : null;
  return {
    waiting: asked.filter((i) => i.status === "requested").length,
    asked: asked.length,
    accepted: mine.filter((i) => i.accepted_at).length,
    usualAnswer: middle === null ? null : middle < 24 ? "within a day" : `about ${Math.round(middle / 24)} days`,
    lenders: contacts.filter((c) => c.loan_ids.length).length,
    repeat: contacts.filter((c) => c.loan_ids.length > 1).length,
  };
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function fileProblem(f: { name: string; size: number }): string | null {
  if (!/^[^/\\]{1,116}\.pdf$/i.test(f.name)) return "Choose a PDF with a name of up to 120 characters.";
  if (f.size < 1) return "That file is empty.";
  if (f.size > MAX_FILE_BYTES) return "Files can be up to 10 MB.";
  return null;
}

/** A PDF starts with "%PDF-". Stops another kind of file being stored under a .pdf name. */
export const looksLikePdf = (firstBytes: Uint8Array) => new TextDecoder("latin1").decode(firstBytes.slice(0, 5)) === "%PDF-";

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function parsePreferences(form: FormData) {
  const errors: FieldErrors = {};
  const chosen = (name: string, options: readonly string[]) => options.filter((o) => form.getAll(name).includes(o));
  const months = (name: string) => {
    const n = Number(String(form.get(name) ?? ""));
    if (!Number.isInteger(n) || n < 3 || n > 36) errors[name] = ["Enter whole months, from 3 to 36."];
    return n;
  };
  const whole = (name: string, min: number, max: number, message: string) => {
    const raw = String(form.get(name) ?? "").replace(/[£,%\s]/g, "");
    if (!raw) return null;
    const n = /^\d{1,9}$/.test(raw) ? Number(raw) : Number.NaN;
    if (!(n >= min && n <= max)) errors[name] = [message];
    return n;
  };
  const freeFrom = String(form.get("fundsFrom") ?? "").trim();
  if (freeFrom && !(/^20\d{2}-\d{2}-\d{2}$/.test(freeFrom) && freeFrom >= "2020" && !Number.isNaN(Date.parse(freeFrom)))) errors.fundsFrom = ["Enter a real date, or leave it empty."];
  const strength: InvestorPreferencesFields["strength"] = {};
  for (const { key } of WISHES) {
    const v = form.get(`strength_${key}`);
    if (v === "must" || v === "prefer" || v === "flexible") strength[key] = v;
  }
  const row: InvestorPreferencesFields = {
    findable: form.get("findable") === "on",
    strategies: chosen("strategies", STRATEGIES),
    regions: chosen("regions", REGIONS),
    months_min: months("monthsMin"),
    months_max: months("monthsMax"),
    property_types: chosen("propertyTypes", PROPERTY_TYPES),
    security: chosen("security", SECURITY),
    amount_min: whole("amountMin", 1_000, 100_000_000, "Enter whole pounds, £1,000 or more, or leave it empty."),
    amount_max: whole("amountMax", 1_000, 100_000_000, "Enter whole pounds, £1,000 or more, or leave it empty."),
    borrowing_max: whole("borrowingMax", 1, 100, "Enter a percentage from 1 to 100, or leave it empty."),
    projects_min: whole("projectsMin", 1, 100, "Enter a number from 1 to 100, or leave it empty."),
    funds_from: freeFrom || null,
    strength,
  };
  // A must-have with nothing chosen would quietly do nothing.
  const empty: [keyof typeof strength, boolean, string, string][] = [
    ["regions", !row.regions.length, "strength_regions", "Choose at least one area, or make areas flexible."],
    ["strategies", !row.strategies.length, "strength_strategies", "Choose at least one kind of project, or make it flexible."],
    ["property_types", !row.property_types.length, "strength_property_types", "Choose at least one property type, or make it flexible."],
    ["security", !row.security.length, "strength_security", "Choose at least one kind of security, or make it flexible."],
    ["amount", row.amount_min === null && row.amount_max === null, "strength_amount", "Enter an amount, or make it flexible."],
    ["borrowing", row.borrowing_max === null, "strength_borrowing", "Enter a percentage, or make borrowing flexible."],
    ["projects", row.projects_min === null, "strength_projects", "Enter a number, or make experience flexible."],
  ];
  for (const [key, nothing, field, message] of empty) if (strength[key] === "must" && nothing) errors[field] = [message];
  if (row.amount_min !== null && row.amount_max !== null && row.amount_min > row.amount_max) errors.amountMax = ["The largest amount must not be smaller than the smallest."];
  if (!Object.keys(errors).length && row.months_min > row.months_max) errors.monthsMax = ["The longest loan must not be shorter than the shortest."];
  return { row, errors };
}
