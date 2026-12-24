import { DEVELOPMENTS, fundingLedger, type DevDocument, type Development, type Security } from "@/lib/marketplace";
import { formatPounds } from "@/lib/format";
import type { DealParty, MilestoneEventKind } from "@/lib/database.types";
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

export type IntroStatus = "requested" | "accepted" | "declined" | "withdrawn" | "terms_recorded";

export type Message = { id: string; from: Side; at: string; text: string; scripted?: boolean };

export type DocView = { doc: string; at: string };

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
export type TermsChange = { by: Side; at: string; terms: RecordedTerms };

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
  messages: Message[];
  docViews: DocView[];
  /** Names of documents the investor marked as reviewed. */
  docsReviewed: string[];
  docQuestions: DocQuestion[];
  diligence: Partial<Record<DiligenceKey, DiligenceAnswer>>;
  terms?: RecordedTerms;
  /** Which sides have confirmed `terms`. Both must, as with every two-key record. */
  termsConfirmedBy: Side[];
  termsHistory: TermsChange[];
  /** Steps recorded on the loan since the terms were agreed. */
  loanEvents: LoanEvent[];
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
  const open = args.existing.find(
    (x) => x.developmentSlug === args.dev.slug && x.investorRef === args.investorRef && (x.status === "requested" || x.status === "accepted" || x.status === "terms_recorded"),
  );
  if (open) return { ok: false, reason: `There is already an introduction about this development (${open.id}). Open it instead.` };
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
      messages: [{ id: `${args.id}-m1`, from: args.startedBy, at: args.now, text: note }],
      docViews: [],
      docsReviewed: [],
      docQuestions: [],
      diligence: {},
      termsConfirmedBy: [],
      termsHistory: [],
      loanEvents: [],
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

export function withdraw(i: Introduction, by: Side, now: string): Result {
  if (i.status !== "requested") return { ok: false, reason: "Only an introduction still waiting for an answer can be withdrawn." };
  if (by !== i.startedBy) return { ok: false, reason: "Only the side that asked can withdraw. You can decline instead." };
  return { ok: true, intro: { ...i, status: "withdrawn", respondedOn: now } };
}

export function isOpen(i: Introduction): boolean {
  return i.status === "accepted" || i.status === "terms_recorded";
}

export function sendMessage(i: Introduction, by: Side, text: string, now: string): Result {
  if (!isOpen(i)) return { ok: false, reason: "Messages open once both sides have accepted the introduction." };
  const t = text.trim();
  if (!t) return { ok: false, reason: "Write a message first." };
  if (t.length > 1000) return { ok: false, reason: "Keep messages under 1,000 characters." };
  return { ok: true, intro: { ...i, messages: [...i.messages, { id: `${i.id}-m${i.messages.length + 1}`, from: by, at: now, text: t }] } };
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

export function openDocument(i: Introduction, by: Side, doc: string, now: string): Result {
  if (!isOpen(i)) return { ok: false, reason: "The document room opens once both sides have accepted the introduction." };
  if (!documentsFor(i).some((d) => d.name === doc)) return { ok: false, reason: "That document is not in this room." };
  // The operator's own views are not logged: the log tells the operator what the investor has read.
  if (by === "operator") return { ok: true, intro: i };
  return { ok: true, intro: { ...i, docViews: [...i.docViews, { doc, at: now }] } };
}

/** Only the investor can say they have reviewed a document, and only after opening it. */
export function setReviewed(i: Introduction, by: Side, doc: string, reviewed: boolean): Result {
  if (by !== "investor") return { ok: false, reason: "Only the investor can say what they have reviewed." };
  if (!i.docViews.some((v) => v.doc === doc)) return { ok: false, reason: "Open the document before you mark it as reviewed." };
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
    opened: names.filter((n) => i.docViews.some((v) => v.doc === n)).length,
    reviewed: names.filter((n) => i.docsReviewed.includes(n)).length,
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
export function recordTerms(i: Introduction, by: Side, terms: RecordedTerms, now: string): Result {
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
  const confirmed: Side[] = same ? Array.from(new Set([...i.termsConfirmedBy, by])) : [by];
  const both = confirmed.includes("investor") && confirmed.includes("operator");
  return {
    ok: true,
    intro: {
      ...i,
      terms: kept,
      termsConfirmedBy: confirmed,
      termsHistory: same ? i.termsHistory : [...i.termsHistory, { by, at: now, terms: kept }],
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
  declined: "Declined",
  withdrawn: "Withdrawn",
  terms_recorded: "Terms recorded by both",
};

/** Steps shown along the top of the room, matching the journey in the programme. */
export function stepsFor(i: Introduction): { label: string; done: boolean }[] {
  const docs = docSummary(i);
  return [
    { label: "Introduction requested", done: true },
    { label: "Accepted by both", done: isOpen(i) },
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
