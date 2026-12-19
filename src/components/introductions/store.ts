"use client";

import { useSyncExternalStore } from "react";
import { seededIntroductions, type Introduction, type Side } from "@/lib/introductions";

/**
 * The demonstration's introductions, kept only in this browser's
 * localStorage. Nothing is sent to our servers or to anyone else.
 */
export type IntroState = { intros: Introduction[]; side: Side; next: number };

const KEY = "cosignal.introductions.v1";
const SEED_DATE = "2026-12-01";
const START: IntroState = { intros: seededIntroductions(SEED_DATE), side: "investor", next: 102 };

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
    messages: Array.isArray(i.messages) ? i.messages.map((m) => ({ id: String(m.id), from: m.from === "operator" ? "operator" : "investor", at: String(m.at), text: String(m.text), scripted: m.scripted === true })) : [],
    docViews: Array.isArray(i.docViews) ? i.docViews.map((v) => ({ doc: String(v.doc), at: String(v.at) })) : [],
    diligence: { ...(i.diligence ?? {}) },
    terms: i.terms ? { amount: Number(i.terms.amount), months: Number(i.terms.months), security: i.terms.security } : undefined,
    termsConfirmedBy: Array.isArray(i.termsConfirmedBy) ? i.termsConfirmedBy.filter((s) => s === "investor" || s === "operator") : [],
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
