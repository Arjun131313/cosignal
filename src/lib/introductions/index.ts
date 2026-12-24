import { DEVELOPMENTS, fundingLedger, type DevDocument, type Development, type Security } from "@/lib/marketplace";
import { formatDate, formatPounds } from "@/lib/format";
import type { DealParty, MilestoneEventKind } from "@/lib/database.types";
import type { MoneyEntry } from "@/lib/loan-money";
import { INVESTOR_PROFILES } from "@/lib/marketplace/investors";

/**
 * Simulated introductions between FICTIONAL investors and operators.
 *
 * Everything here runs in the visitor's browser only. Nothing is sent, nobody
 * is contacted and no money moves. Real introductions stay switched off until
 * written specialist regulatory advice.
 *
 * The journey: one side asks, the other side accepts or declines (mutual
 * acceptance), then the two sides can message and the investor can open the
 * development's document room. The investor works through their own due
 * diligence, and finally both sides record the terms they agreed privately.
 * We record terms; we never set them. The rate is never recorded or shown.
 */

export type Side = "investor" | "operator";

export type IntroStatus = "requested" | "accepted" | "paused" | "declined" | "withdrawn" | "closed" | "terms_recorded";

/** One question the side that was asked can put before deciding. */
export type Ask = { text: string; at: string; answer?: { text: string; at: string } };

export type Meeting = { kind: MeetingKind; date: string; by: Side; agreed: boolean };
export const MEETING_KINDS = ["Site visit", "Phone or video call"] as const;
export type MeetingKind = (typeof MEETING_KINDS)[number];

/** Pausing, closing and meetings, in order. Never edited or removed. */
export type IntroEvent = { by: Side; at: string; text: string };

export const CLOSE_REASONS = ["Not the right project", "The timing does not work", "We could not agree terms", "Found what was needed elsewhere", "I would rather not say"] as const;

export type Message = { id: string; from: Side; at: string; text: string; scripted?: boolean; doc?: string; report?: { by: Side; why: string; at: string } };

/** `version` is missing on the first version of a document. */
export type DocView = { doc: string; at: string; version?: number };

/** What the operator has set for one document. Investors can open it unless this says otherwise. */
export type DocControl = {
  /** Later versions only, oldest first. The original is version 1. */
  versions: { at: string; why: string }[];
  /** Last day it can be opened. */
  until?: string;
  stopped?: boolean;
  download?: boolean;
};

/** Everything that happened to the documents, in order. Both sides see it. */
export type DocLogEntry = { at: string; by: Side; doc: string; text: string };

/** Opening a document is not reading it, so the investor marks each one as reviewed. */
export type DocQuestion = { id: string; doc: string; text: string; at: string; answer?: { text: string; at: string } };

export const DILIGENCE = [
  { key: "documents", label: "Read the valuation, title and planning documents" },
  { key: "visit", label: "Visit the property" },
  { key: "legal", label: "Take independent legal advice on the loan agreement and the security" },
  { key: "financial", label: "Take independent financial advice" },
  { key: "risk", label: "Understand that I could lose some or all of the money I lend, and that interest is not guaranteed" },
] as const;

export type DiligenceKey = (typeof DILIGENCE)[number]["key"];

export const DILIGENCE_ANSWERS = { done: "Done", declined: "Decided not to", more: "Need more evidence" } as const;
export type DiligenceAnswer = keyof typeof DILIGENCE_ANSWERS;

/** What both sides record once they have agreed terms privately. No rate: that stays between them. */
export type RecordedTerms = {
  amount: number;
  months: number;
  security: Security;
  /** Why the amount is below the listing's smallest loan. Kept with the record. */
  belowMinimum?: string;
};

/** One entry each time a side puts forward different terms. Never edited or removed. */
export type TermsChange = { by: Side; at: string; terms: RecordedTerms; why?: string };

/** A step pressed on the loan record this introduction became. */
export type LoanEvent = { id: number; milestone: number; party: DealParty; kind: MilestoneEventKind; note?: string };

export type Introduction = {
  id: string;
  developmentSlug: string;
  operatorSlug: string;
  /** "YOU" for the visitor's own investor profile, otherwise a fictional INV- reference. */
  investorRef: string;
  startedBy: Side;
  status: IntroStatus;
  requestedOn: string;
  respondedOn?: string;
  ask?: Ask;
  meeting?: Meeting;
  events: IntroEvent[];
  messages: Message[];
  docViews: DocView[];
  /** Names of documents the investor marked as reviewed. */
  docsReviewed: string[];
  docQuestions: DocQuestion[];
  docControls: Record<string, DocControl>;
  docLog: DocLogEntry[];
  /** Set while one side has blocked the other. Only that side can undo it. */
  blockedBy?: Side;
  diligence: Partial<Record<DiligenceKey, DiligenceAnswer>>;
  terms?: RecordedTerms;
  /** Which sides have confirmed `terms`. Both must, as with every two-key record. */
  termsConfirmedBy: Side[];
  termsHistory: TermsChange[];
  /** Steps recorded on the loan since the terms were agreed. */
  loanEvents: LoanEvent[];
  /** Further amounts lent and part repayments recorded on that loan. */
  loanMoney: MoneyEntry[];
  fictional: true;
};

export type Result = { ok: true; intro: Introduction } | { ok: false; reason: string };

const other = (s: Side): Side => (s === "investor" ? "operator" : "investor");

export const SIDE_NAME: Record<Side, string> = { investor: "the investor", operator: "the operator" };

export function developmentFor(i: Pick<Introduction, "developmentSlug">): Development | undefined {
  return DEVELOPMENTS.find((d) => d.slug === i.developmentSlug);
}

/** Only developments still seeking capital can take a new introduction. */
export function canStart(dev: Development | undefined): string | null {
  if (!dev) return "We could not find that development.";
  if (dev.status !== "Seeking capital") return `This development is ${dev.status.toLowerCase()}, so it is not taking new introductions.`;
  return null;
}

/** A title in the middle of a sentence, keeping initials such as HMO. */
export const midSentence = (title: string) => title.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

export function openingNote(startedBy: Side, dev: Development): string {
  return startedBy === "investor"
    ? `Hello. I have read the listing for ${midSentence(dev.title)} in ${dev.place.town} and would like to find out more before deciding anything.`
    : `Hello. Your stated preferences include this kind of project: ${midSentence(dev.title)} in ${dev.place.town}. Would you like an introduction? There is no obligation.`;
}

/** An email address, a web address or a UK phone number. Kept out until both sides have said yes. */
const CONTACT = /[\w.+-]+@[\w-]+\.\w+|https?:\/\/|www\.|(?:\+44|\b0)(?:[\s-]?\d){9,10}\b/i;
const NO_CONTACT = "Leave out email addresses, links and phone numbers. You can share them once both sides have accepted.";

/** Requests one side can have waiting at a time, so nobody can message every listing at once. */
export const MAX_WAITING = 5;

const LIVE: IntroStatus[] = ["requested", "accepted", "paused", "terms_recorded"];

export function startIntroduction(args: {
  id: string;
  dev: Development;
  investorRef: string;
  startedBy: Side;
  note: string;
  now: string;
  existing: Introduction[];
}): Result {
  const problem = canStart(args.dev);
  if (problem) return { ok: false, reason: problem };
  const note = args.note.trim();
  if (!note) return { ok: false, reason: "Write a short note so the other side knows why you are asking." };
  if (note.length > 1000) return { ok: false, reason: "Keep the note under 1,000 characters." };
  if (CONTACT.test(note)) return { ok: false, reason: NO_CONTACT };
  if (args.existing.some((x) => x.blockedBy && x.operatorSlug === args.dev.operatorSlug && x.investorRef === args.investorRef))
    return { ok: false, reason: "One of you has blocked the other in an earlier introduction, so a new one cannot start." };
  const open = args.existing.find(
    (x) => x.developmentSlug === args.dev.slug && x.investorRef === args.investorRef && LIVE.includes(x.status),
  );
  if (open) return { ok: false, reason: `There is already an introduction about this development (${open.id}). Open it instead.` };
  const sender = (x: Introduction) => x.startedBy === args.startedBy && (args.startedBy === "investor" ? x.investorRef === args.investorRef : x.operatorSlug === args.dev.operatorSlug);
  if (args.existing.filter((x) => x.status === "requested" && sender(x)).length >= MAX_WAITING)
    return { ok: false, reason: `You already have ${MAX_WAITING} requests waiting for an answer. Withdraw one, or wait for a reply, before you ask again.` };
  return {
    ok: true,
    intro: {
      id: args.id,
      developmentSlug: args.dev.slug,
      operatorSlug: args.dev.operatorSlug,
      investorRef: args.investorRef,
      startedBy: args.startedBy,
      status: "requested",
      requestedOn: args.now,
      events: [],
      messages: [{ id: `${args.id}-m1`, from: args.startedBy, at: args.now, text: note }],
      docViews: [],
      docsReviewed: [],
      docQuestions: [],
      docControls: {},
      docLog: [],
      diligence: {},
      termsConfirmedBy: [],
      termsHistory: [],
      loanEvents: [],
      loanMoney: [],
      fictional: true,
    },
  };
}

/** Mutual acceptance: only the side that was asked can accept or decline. */
export function respond(i: Introduction, by: Side, accept: boolean, now: string): Result {
  if (i.status !== "requested") return { ok: false, reason: "This introduction has already been answered." };
  if (by === i.startedBy) return { ok: false, reason: `You asked for this introduction, so ${SIDE_NAME[other(by)]} has to accept it. Switch side to answer as them.` };
  return { ok: true, intro: { ...i, status: accept ? "accepted" : "declined", respondedOn: now } };
}

/** The side that was asked can put one question before it decides. */
export function askFirst(i: Introduction, by: Side, text: string, now: string): Result {
  if (i.status !== "requested") return { ok: false, reason: "This introduction has already been answered." };
  if (by === i.startedBy) return { ok: false, reason: "Only the side that was asked can put a question first." };
  if (i.ask) return { ok: false, reason: "You have already asked your question. Accept or decline once you have the answer." };
  const t = text.trim();
  if (t.length < 10) return { ok: false, reason: "Write your question in a sentence (at least 10 characters)." };
  if (t.length > 500) return { ok: false, reason: "Keep the question under 500 characters." };
  if (CONTACT.test(t)) return { ok: false, reason: NO_CONTACT };
  return { ok: true, intro: { ...i, ask: { text: t, at: now } } };
}

export function answerAsk(i: Introduction, by: Side, text: string, now: string): Result {
  if (i.status !== "requested" || !i.ask || i.ask.answer) return { ok: false, reason: "There is no question waiting for an answer." };
  if (by !== i.startedBy) return { ok: false, reason: `${by === "investor" ? "The operator" : "The investor"} answers this one.` };
  const t = text.trim();
  if (t.length < 10) return { ok: false, reason: "Write an answer of at least 10 characters." };
  if (t.length > 500) return { ok: false, reason: "Keep the answer under 500 characters." };
  if (CONTACT.test(t)) return { ok: false, reason: NO_CONTACT };
  return { ok: true, intro: { ...i, ask: { ...i.ask, answer: { text: t, at: now } } } };
}

/** Either side can pause, and either can start again. Nothing is lost in between. */
export function pause(i: Introduction, by: Side, now: string): Result {
  if (i.status !== "accepted") return { ok: false, reason: "Only an open introduction can be paused." };
  return { ok: true, intro: { ...i, status: "paused", events: [...i.events, { by, at: now, text: "paused the introduction" }] } };
}

export function resume(i: Introduction, by: Side, now: string): Result {
  if (i.status !== "paused") return { ok: false, reason: "This introduction is not paused." };
  return { ok: true, intro: { ...i, status: "accepted", events: [...i.events, { by, at: now, text: "started it again" }] } };
}

/** Ends an accepted introduction. The record stays; a loan already recorded cannot be closed this way. */
export function close(i: Introduction, by: Side, why: string, now: string): Result {
  if (i.status === "terms_recorded") return { ok: false, reason: "The terms are recorded, so this is a loan now. Carry on in the loan record." };
  if (i.status !== "accepted" && i.status !== "paused") return { ok: false, reason: "Only an accepted introduction can be closed." };
  if (!(CLOSE_REASONS as readonly string[]).includes(why)) return { ok: false, reason: "Choose a reason first." };
  return { ok: true, intro: { ...i, status: "closed", events: [...i.events, { by, at: now, text: `closed the introduction. Reason: ${why.toLowerCase().replace(/^i /, "I ")}` }] } };
}

/** One side suggests a date, the other agrees. Like everything else, it counts once both have said yes. */
export function suggestMeeting(i: Introduction, by: Side, kind: MeetingKind, date: string, now: string): Result {
  if (!isOpen(i)) return { ok: false, reason: "Meetings can be arranged once both sides have accepted the introduction." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, reason: "Choose a date." };
  if (date < now) return { ok: false, reason: "Choose a date that has not passed." };
  return { ok: true, intro: { ...i, meeting: { kind, date, by, agreed: false }, events: [...i.events, { by, at: now, text: `suggested a ${kind.toLowerCase()} on ${formatDate(date)}` }] } };
}

export function agreeMeeting(i: Introduction, by: Side, now: string): Result {
  if (!isOpen(i) || !i.meeting || i.meeting.agreed) return { ok: false, reason: "There is no date waiting for an answer." };
  if (by === i.meeting.by) return { ok: false, reason: `You suggested this date, so ${SIDE_NAME[other(by)]} has to agree to it.` };
  return { ok: true, intro: { ...i, meeting: { ...i.meeting, agreed: true }, events: [...i.events, { by, at: now, text: `agreed the ${i.meeting.kind.toLowerCase()} on ${formatDate(i.meeting.date)}` }] } };
}

export function withdraw(i: Introduction, by: Side, now: string): Result {
  if (i.status !== "requested") return { ok: false, reason: "Only an introduction still waiting for an answer can be withdrawn." };
  if (by !== i.startedBy) return { ok: false, reason: "Only the side that asked can withdraw. You can decline instead." };
  return { ok: true, intro: { ...i, status: "withdrawn", respondedOn: now } };
}

/** Both sides said yes at some point, whatever happened since. */
export function wasAccepted(i: Introduction): boolean {
  return i.status !== "requested" && i.status !== "declined" && i.status !== "withdrawn";
}

export function isOpen(i: Introduction): boolean {
  return !i.blockedBy && (i.status === "accepted" || i.status === "terms_recorded");
}

export function sendMessage(i: Introduction, by: Side, text: string, now: string, doc?: string): Result {
  if (!isOpen(i)) return { ok: false, reason: "Messages open once both sides have accepted the introduction." };
  const t = text.trim();
  if (!t) return { ok: false, reason: "Write a message first." };
  if (t.length > 1000) return { ok: false, reason: "Keep messages under 1,000 characters." };
  if (doc && !documentsFor(i).some((d) => d.name === doc)) return { ok: false, reason: "That document is not in this room." };
  return { ok: true, intro: { ...i, messages: [...i.messages, { id: `${i.id}-m${i.messages.length + 1}`, from: by, at: now, text: t, ...(doc ? { doc } : {}) }] } };
}

export const REPORT_REASONS = ["Pressure to decide or send money", "A promise about returns or safety", "Rude or threatening", "Asks me to go around the checks", "Something else"] as const;

/** Only the side that received a message can report it, once. The message stays where it is. */
export function reportMessage(i: Introduction, by: Side, id: string, why: string, now: string): Result {
  const m = i.messages.find((x) => x.id === id);
  if (!m || m.from === by) return { ok: false, reason: "You can report a message the other side sent." };
  if (m.report) return { ok: false, reason: "You have already reported this message." };
  if (!(REPORT_REASONS as readonly string[]).includes(why)) return { ok: false, reason: "Choose what is wrong with it." };
  return { ok: true, intro: { ...i, messages: i.messages.map((x) => (x.id === id ? { ...x, report: { by, why, at: now } } : x)) } };
}

/** Stops messages and documents both ways at once. A loan already recorded carries on in its own record. */
export function block(i: Introduction, by: Side, now: string): Result {
  if (i.blockedBy) return { ok: false, reason: "This introduction is already blocked." };
  if (!wasAccepted(i) || i.status === "closed") return { ok: false, reason: "There is nothing open to block." };
  return { ok: true, intro: { ...i, blockedBy: by, events: [...i.events, { by, at: now, text: "blocked the other side" }] } };
}

export function unblock(i: Introduction, by: Side, now: string): Result {
  if (i.blockedBy !== by) return { ok: false, reason: "Only the side that blocked can undo it." };
  return { ok: true, intro: { ...i, blockedBy: undefined, events: [...i.events, { by, at: now, text: "removed the block" }] } };
}

const REPLIES: Record<Side, string[]> = {
  operator: [
    "Thanks for getting in touch. The valuation, title and planning documents are in the document room. Ask me anything about them.",
    "Good question. The build programme in the documents shows the stages; I will post photos at each one.",
    "Happy to arrange a visit. Any weekday works. Bring your own surveyor if you would like to.",
    "Understood. Please take independent legal advice on the agreement and the charge before you decide.",
  ],
  investor: [
    "Thank you. I will read the documents and come back with questions.",
    "Could you say more about the contingency in the cost schedule?",
    "I would like to visit before deciding. Which days suit you?",
    "I am speaking to my solicitor this week and will let you know.",
  ],
};

/** The fictional other side answers, so one visitor can see the whole conversation. Marked as scripted. */
export function scriptedReply(i: Introduction, from: Side, now: string): Introduction {
  const sent = i.messages.filter((m) => m.from === from).length;
  const lines = REPLIES[from];
  const text = lines[Math.min(sent, lines.length - 1)];
  return { ...i, messages: [...i.messages, { id: `${i.id}-m${i.messages.length + 1}`, from, at: now, text, scripted: true }] };
}

/** The document room opens only after mutual acceptance, and only for the development's own documents. */
export function documentsFor(i: Introduction): DevDocument[] {
  return developmentFor(i)?.documents ?? [];
}

const control = (i: Introduction, doc: string): DocControl => (Object.hasOwn(i.docControls, doc) ? i.docControls[doc] : { versions: [] });

export type DocState = DocControl & { version: number; opened?: string; reviewed: boolean; /** Why the investor cannot open it today. */ closed: string | null };

/** Opened and reviewed always mean the version there now, never an older one. */
export function docState(i: Introduction, doc: string, now: string): DocState {
  const c = control(i, doc);
  const version = c.versions.length + 1;
  const opened = i.docViews.filter((v) => v.doc === doc && (v.version ?? 1) === version).at(-1)?.at;
  const closed = c.stopped ? "The operator has stopped access to this document." : c.until && now > c.until ? `Access ended on ${formatDate(c.until)}. Ask the operator to extend it.` : null;
  return { ...c, version, opened, reviewed: !!opened && i.docsReviewed.includes(doc), closed };
}

const inRoom = (i: Introduction, doc: string): string | null =>
  !isOpen(i) ? "The document room opens once both sides have accepted the introduction." : !documentsFor(i).some((d) => d.name === doc) ? "That document is not in this room." : null;

const logged = (i: Introduction, by: Side, doc: string, text: string, at: string): Introduction => ({ ...i, docLog: [...i.docLog, { at, by, doc, text }] });

export function openDocument(i: Introduction, by: Side, doc: string, now: string): Result {
  const problem = inRoom(i, doc);
  if (problem) return { ok: false, reason: problem };
  // The operator's own views are not logged: the log tells the operator what the investor has read.
  if (by === "operator") return { ok: true, intro: i };
  const { closed, version } = docState(i, doc, now);
  if (closed) return { ok: false, reason: closed };
  return { ok: true, intro: logged({ ...i, docViews: [...i.docViews, { doc, at: now, ...(version > 1 ? { version } : {}) }] }, by, doc, `opened version ${version}`, now) };
}

export function downloadDocument(i: Introduction, by: Side, doc: string, now: string): Result {
  const problem = inRoom(i, doc);
  if (problem) return { ok: false, reason: problem };
  const s = docState(i, doc, now);
  if (by === "investor" && s.closed) return { ok: false, reason: s.closed };
  if (by === "investor" && !s.download) return { ok: false, reason: "The operator has not allowed a copy of this document. You can still read it here." };
  return { ok: true, intro: by === "operator" ? i : logged(i, by, doc, `downloaded version ${s.version}`, now) };
}

/** A new version has to be read again, so the investor's review of the old one stops counting. */
export function replaceDocument(i: Introduction, by: Side, doc: string, why: string, now: string): Result {
  const problem = inRoom(i, doc);
  if (problem) return { ok: false, reason: problem };
  if (by !== "operator") return { ok: false, reason: "Only the operator can replace a document." };
  const w = why.trim();
  if (w.length < 10) return { ok: false, reason: "Say what changed (at least 10 characters), so the investor knows what to read again." };
  const c = control(i, doc);
  const versions = [...c.versions, { at: now, why: w.slice(0, 300) }];
  return { ok: true, intro: logged({ ...i, docControls: { ...i.docControls, [doc]: { ...c, versions } }, docsReviewed: i.docsReviewed.filter((d) => d !== doc) }, by, doc, `added version ${versions.length + 1}: ${w.slice(0, 300)}`, now) };
}

export type DocAccess = { stopped?: boolean; download?: boolean; until?: string | null };

export function setDocAccess(i: Introduction, by: Side, doc: string, change: DocAccess, now: string): Result {
  const problem = inRoom(i, doc);
  if (problem) return { ok: false, reason: problem };
  if (by !== "operator") return { ok: false, reason: "Only the operator can change who can open a document." };
  if (change.until && (!/^\d{4}-\d{2}-\d{2}$/.test(change.until) || Number.isNaN(Date.parse(change.until)) || change.until < now)) return { ok: false, reason: "Choose today or a later date." };
  const next: DocControl = { ...control(i, doc) };
  const said: string[] = [];
  if (change.stopped !== undefined) { next.stopped = change.stopped; said.push(change.stopped ? "stopped access" : "gave access again"); }
  if (change.download !== undefined) { next.download = change.download; said.push(change.download ? "allowed copies" : "stopped copies"); }
  if (change.until !== undefined) { next.until = change.until ?? undefined; said.push(change.until ? `set access to end after ${formatDate(change.until)}` : "removed the end date"); }
  if (!said.length) return { ok: false, reason: "Choose what to change." };
  return { ok: true, intro: logged({ ...i, docControls: { ...i.docControls, [doc]: next } }, by, doc, said.join(" and "), now) };
}

/** Only the investor can say they have reviewed a document, and only after opening the version there now. */
export function setReviewed(i: Introduction, by: Side, doc: string, reviewed: boolean, now = ""): Result {
  if (by !== "investor") return { ok: false, reason: "Only the investor can say what they have reviewed." };
  if (!docState(i, doc, now).opened) return { ok: false, reason: "Open the document before you mark it as reviewed." };
  return { ok: true, intro: { ...i, docsReviewed: [...i.docsReviewed.filter((d) => d !== doc), ...(reviewed ? [doc] : [])] } };
}

export function askAboutDocument(i: Introduction, by: Side, doc: string, text: string, now: string): Result {
  if (!isOpen(i)) return { ok: false, reason: "The document room opens once both sides have accepted the introduction." };
  if (by !== "investor") return { ok: false, reason: "Questions about documents come from the investor." };
  if (!documentsFor(i).some((d) => d.name === doc)) return { ok: false, reason: "That document is not in this room." };
  const t = text.trim();
  if (t.length < 10) return { ok: false, reason: "Write your question in a sentence (at least 10 characters)." };
  if (t.length > 500) return { ok: false, reason: "Keep the question under 500 characters." };
  return { ok: true, intro: { ...i, docQuestions: [...i.docQuestions, { id: `${i.id}-q${i.docQuestions.length + 1}`, doc, text: t, at: now }] } };
}

export function answerDocQuestion(i: Introduction, by: Side, id: string, text: string, now: string): Result {
  if (by !== "operator") return { ok: false, reason: "The operator answers questions about their documents." };
  const t = text.trim();
  if (t.length < 10) return { ok: false, reason: "Write an answer of at least 10 characters." };
  if (!i.docQuestions.some((q) => q.id === id && !q.answer)) return { ok: false, reason: "That question has already been answered." };
  return { ok: true, intro: { ...i, docQuestions: i.docQuestions.map((q) => (q.id === id ? { ...q, answer: { text: t.slice(0, 500), at: now } } : q)) } };
}

export type DocSummary = { total: number; opened: number; reviewed: number; questions: number };

export function docSummary(i: Introduction): DocSummary {
  const names = documentsFor(i).map((d) => d.name);
  return {
    total: names.length,
    opened: names.filter((n) => docState(i, n, "").opened).length,
    reviewed: names.filter((n) => docState(i, n, "").reviewed).length,
    questions: i.docQuestions.filter((q) => !q.answer).length,
  };
}

export function docSummaryText({ total, opened, reviewed, questions }: DocSummary): string {
  return `${opened} of ${total} documents opened. ${reviewed} of ${total} marked as reviewed. ${questions} outstanding ${questions === 1 ? "question" : "questions"}.`;
}

export function setDiligence(i: Introduction, by: Side, key: DiligenceKey, value: DiligenceAnswer | null): Result {
  if (by !== "investor") return { ok: false, reason: "The due diligence list belongs to the investor. Operators cannot answer it for them." };
  if (!isOpen(i)) return { ok: false, reason: "Due diligence starts once both sides have accepted the introduction." };
  if (key === "risk" && value === "declined") return { ok: false, reason: "This one cannot be skipped. Lending always puts your money at risk." };
  const diligence = { ...i.diligence };
  if (value) diligence[key] = value;
  else delete diligence[key];
  return { ok: true, intro: { ...i, diligence } };
}

/** Every item answered, with nothing still needing evidence. It says the investor has decided, not that the loan is safe. */
export function diligenceDone(i: Introduction): boolean {
  return DILIGENCE.every((d) => i.diligence[d.key] === "done" || i.diligence[d.key] === "declined");
}

/**
 * Either side proposes the terms they agreed privately; the other confirms.
 * A different figure from the second side replaces the record and needs the
 * first side to confirm again, so nothing counts until both agree. Every
 * version stays in the history.
 */
export function recordTerms(i: Introduction, by: Side, terms: RecordedTerms, now: string, changeReason = ""): Result {
  if (i.status !== "accepted") return { ok: false, reason: i.status === "terms_recorded" ? "Both sides have already confirmed the terms." : "Terms can be recorded once both sides have accepted the introduction." };
  if (!diligenceDone(i)) return { ok: false, reason: "The investor needs to finish their due diligence list first." };
  const dev = developmentFor(i);
  if (!Number.isFinite(terms.amount) || terms.amount < 1000) return { ok: false, reason: "Enter the amount agreed, in pounds." };
  const sought = dev ? (fundingLedger(dev).stillSought ?? dev.fundingRequired) : Infinity;
  if (terms.amount > sought) return { ok: false, reason: `That is more than the ${formatPounds(sought)} this development is still seeking.` };
  if (!Number.isInteger(terms.months) || terms.months < 1 || terms.months > 60) return { ok: false, reason: "Enter the loan length in whole months, between 1 and 60." };
  const small = isBelowMinimum(i, terms.amount);
  // The other side can agree to an exception already on record without typing it again.
  const why = small ? terms.belowMinimum?.trim() || (i.terms?.amount === terms.amount ? i.terms.belowMinimum : undefined) : undefined;
  if (small && (!why || why.length < 10)) return { ok: false, reason: `The listing asks for at least ${formatPounds(dev!.minimumParticipation)}. Say why you agreed a smaller loan (at least 10 characters).` };
  const kept: RecordedTerms = { amount: terms.amount, months: terms.months, security: terms.security, ...(why ? { belowMinimum: why.slice(0, 500) } : {}) };
  const same = i.terms && i.terms.amount === kept.amount && i.terms.months === kept.months && i.terms.security === kept.security && i.terms.belowMinimum === kept.belowMinimum;
  const changed = !!i.terms && !same;
  const whyChanged = changeReason.trim();
  if (changed && whyChanged.length < 10) return { ok: false, reason: "These are different from the terms on record. Say why they changed (at least 10 characters)." };
  const confirmed: Side[] = same ? Array.from(new Set([...i.termsConfirmedBy, by])) : [by];
  const both = confirmed.includes("investor") && confirmed.includes("operator");
  return {
    ok: true,
    intro: {
      ...i,
      terms: kept,
      termsConfirmedBy: confirmed,
      termsHistory: same ? i.termsHistory : [...i.termsHistory, { by, at: now, terms: kept, ...(changed ? { why: whyChanged.slice(0, 500) } : {}) }],
      status: both ? "terms_recorded" : "accepted",
      // Both sides have just confirmed the first step of the loan. Nothing after it has happened yet.
      loanEvents: both ? [{ id: 1, milestone: 0, party: "operator", kind: "confirm" }, { id: 2, milestone: 0, party: "investor", kind: "confirm" }] : i.loanEvents,
    },
  };
}

export function isBelowMinimum(i: Pick<Introduction, "developmentSlug">, amount: number): boolean {
  const dev = developmentFor(i);
  return !!dev && amount < dev.minimumParticipation;
}

/** The loan keeps the introduction's number, so INT-102 becomes L-1102. */
export const loanRefFor = (introId: string) => `L-${1000 + Number(introId.replace(/\D/g, ""))}`;

export const STATUS_LABEL: Record<IntroStatus, string> = {
  requested: "Waiting for an answer",
  accepted: "Accepted by both",
  paused: "Paused",
  declined: "Declined",
  withdrawn: "Withdrawn",
  closed: "Closed",
  terms_recorded: "Terms recorded by both",
};

/** Where an introduction has got to, worked out from what each side has actually done. */
export function statusText(i: Introduction): string {
  if (i.blockedBy) return "Blocked";
  if (i.status === "requested" && i.ask && !i.ask.answer) return "More information requested";
  if (i.status !== "accepted") return STATUS_LABEL[i.status];
  if (i.docViews.length || Object.keys(i.diligence).length) return "Due diligence";
  return i.messages.length > 1 ? "In discussion" : STATUS_LABEL.accepted;
}

/** Whose turn it is, for the list. Null when neither side is waiting on the other. */
export function waitingOn(i: Introduction): Side | null {
  if (i.status === "requested") return i.ask && !i.ask.answer ? i.startedBy : other(i.startedBy);
  if (!isOpen(i)) return null;
  if (i.termsConfirmedBy.length === 1) return other(i.termsConfirmedBy[0]);
  if (i.meeting && !i.meeting.agreed) return other(i.meeting.by);
  return i.docQuestions.some((q) => !q.answer) ? "operator" : null;
}

/** Steps shown along the top of the room, matching the journey in the programme. */
export function stepsFor(i: Introduction): { label: string; done: boolean }[] {
  const docs = docSummary(i);
  return [
    { label: "Introduction requested", done: true },
    { label: "Accepted by both", done: wasAccepted(i) },
    { label: `Documents reviewed: ${docs.reviewed} of ${docs.total}`, done: docs.total > 0 && docs.reviewed === docs.total },
    { label: "Investor's due diligence", done: diligenceDone(i) },
    { label: "Terms agreed privately and recorded", done: i.status === "terms_recorded" },
  ];
}

/** How the investor appears to the operator: a reference and which checks passed. Never balances or documents. */
export function investorShownToOperator(ref: string): { ref: string; checks: string[] } {
  if (ref === "YOU") return { ref: "Your investor profile", checks: ["Identity"] };
  const p = INVESTOR_PROFILES.find((x) => x.ref === ref);
  return { ref: `Investor ${ref}`, checks: p ? [...p.checksPassed] : [] };
}

/** Incoming requests the demonstration operator (Fernhollow) finds waiting, so the operator side has work to do. */
export function seededIntroductions(now: string): Introduction[] {
  const sneinton = DEVELOPMENTS.find((d) => d.slug === "sneinton-seven-bed-hmo")!;
  const r = startIntroduction({ id: "INT-101", dev: sneinton, investorRef: "INV-3K7", startedBy: "investor", note: openingNote("investor", sneinton), now, existing: [] });
  return r.ok ? [r.intro] : [];
}
