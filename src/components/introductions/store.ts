"use client";

import { useSyncExternalStore } from "react";
import { cleanMoney } from "@/lib/loan-money";
import { DILIGENCE, DILIGENCE_ANSWERS, MEETING_KINDS, seededIntroductions, type DiligenceAnswer, type Introduction, type RecordedTerms, type Side } from "@/lib/introductions";

/**
 * The demonstration's introductions, kept only in this browser's
 * localStorage. Nothing is sent to our servers or to anyone else.
 */
export type IntroState = { intros: Introduction[]; side: Side; next: number };

const KEY = "cosignal.introductions.v1";
const SEED_DATE = "2026-12-01";
const START: IntroState = { intros: seededIntroductions(SEED_DATE), side: "investor", next: 102 };

const side = (v: unknown): Side => (v === "operator" ? "operator" : "investor");
const list = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
const terms = (t: RecordedTerms): RecordedTerms => ({ amount: Number(t.amount), months: Number(t.months), security: t.security, ...(t.belowMinimum ? { belowMinimum: String(t.belowMinimum) } : {}) });

/** An older visit saved a plain tick, which meant "done". */
function answers(d: Record<string, unknown> | undefined): Introduction["diligence"] {
  const out: Introduction["diligence"] = {};
  for (const { key } of DILIGENCE) {
    const v = d?.[key];
    if (v === true) out[key] = "done";
    else if (typeof v === "string" && Object.hasOwn(DILIGENCE_ANSWERS, v)) out[key] = v as DiligenceAnswer;
  }
  return out;
}

/** Keep only known fields, so nothing extra (such as a rate) survives in storage. */
function clean(i: Introduction): Introduction {
  return {
    id: String(i.id),
    developmentSlug: String(i.developmentSlug),
    operatorSlug: String(i.operatorSlug),
    investorRef: String(i.investorRef),
    startedBy: i.startedBy === "operator" ? "operator" : "investor",
    status: i.status,
    requestedOn: String(i.requestedOn),
    respondedOn: i.respondedOn ? String(i.respondedOn) : undefined,
    ask: i.ask ? { text: String(i.ask.text), at: String(i.ask.at), answer: i.ask.answer ? { text: String(i.ask.answer.text), at: String(i.ask.answer.at) } : undefined } : undefined,
    meeting: i.meeting && MEETING_KINDS.includes(i.meeting.kind) ? { kind: i.meeting.kind, date: String(i.meeting.date), by: side(i.meeting.by), agreed: i.meeting.agreed === true } : undefined,
    events: list(i.events).map((e) => ({ by: side(e.by), at: String(e.at), text: String(e.text) })),
    messages: Array.isArray(i.messages) ? i.messages.map((m) => ({ id: String(m.id), from: m.from === "operator" ? "operator" : "investor", at: String(m.at), text: String(m.text), scripted: m.scripted === true, ...(m.doc ? { doc: String(m.doc) } : {}), ...(m.report ? { report: { by: side(m.report.by), why: String(m.report.why), at: String(m.report.at) } } : {}) })) : [],
    docViews: Array.isArray(i.docViews) ? i.docViews.map((v) => ({ doc: String(v.doc), at: String(v.at), ...(Number(v.version) > 1 ? { version: Number(v.version) } : {}) })) : [],
    docsReviewed: list(i.docsReviewed).map(String),
    docQuestions: list(i.docQuestions).map((q) => ({ id: String(q.id), doc: String(q.doc), text: String(q.text), at: String(q.at), answer: q.answer ? { text: String(q.answer.text), at: String(q.answer.at) } : undefined })),
    docControls: Object.fromEntries(
      Object.entries(i.docControls ?? {}).map(([k, c]) => [
        k,
        { versions: list(c?.versions).map((v) => ({ at: String(v.at), why: String(v.why) })), ...(c?.until ? { until: String(c.until) } : {}), stopped: c?.stopped === true, download: c?.download === true },
      ]),
    ),
    docLog: list(i.docLog).map((e) => ({ at: String(e.at), by: side(e.by), doc: String(e.doc), text: String(e.text) })),
    blockedBy: i.blockedBy ? side(i.blockedBy) : undefined,
    diligence: answers(i.diligence),
    terms: i.terms ? terms(i.terms) : undefined,
    termsConfirmedBy: Array.isArray(i.termsConfirmedBy) ? i.termsConfirmedBy.filter((s) => s === "investor" || s === "operator") : [],
    termsHistory: list(i.termsHistory).map((h) => ({ by: side(h.by), at: String(h.at), terms: terms(h.terms), ...(h.why ? { why: String(h.why) } : {}) })),
    loanEvents: list(i.loanEvents)
      .filter((e) => ["confirm", "dispute", "delay", "evidence"].includes(e.kind))
      .map((e) => ({ id: Number(e.id), milestone: Number(e.milestone), party: side(e.party), kind: e.kind, note: e.note ? String(e.note) : undefined })),
    loanMoney: cleanMoney(i.loanMoney),
    fictional: true,
  };
}

let state: IntroState = START;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<IntroState>;
    state = {
      intros: Array.isArray(p.intros) ? p.intros.filter((i) => i && i.fictional === true && typeof i.id === "string").map(clean) : START.intros,
      side: p.side === "operator" ? "operator" : "investor",
      next: typeof p.next === "number" && p.next > 101 ? p.next : START.next,
    };
  } catch {
    state = START;
  }
}

export function setIntros(update: (s: IntroState) => IntroState) {
  load();
  state = update(state);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: the demo still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function replaceIntro(intro: Introduction) {
  setIntros((s) => ({ ...s, intros: s.intros.map((x) => (x.id === intro.id ? intro : x)) }));
}

export function resetIntros() {
  setIntros(() => START);
}

export function useIntros(): IntroState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => START,
  );
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
