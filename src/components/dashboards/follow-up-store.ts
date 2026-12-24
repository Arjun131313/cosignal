"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_CHOICES, FREQUENCIES, NOTICE_KINDS, PREP_TASKS, STAGES, type ContactEdit, type NoticeChoices, type NoticeKind, type Prep, type Stage } from "@/lib/follow-up";

/** Repayment plans, conversation notes and notice choices in the demonstration. Kept in this browser only. */
export type FollowUp = { prep: Record<string, Prep>; contacts: Record<string, ContactEdit>; choices: NoticeChoices; read: string[] };

const KEY = "cosignal.follow-up.v1";
const START: FollowUp = { prep: {}, contacts: {}, choices: DEFAULT_CHOICES, read: [] };

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : undefined);
const entries = (v: unknown) => Object.entries((v && typeof v === "object" ? v : {}) as Record<string, never>).filter(([k]) => k !== "__proto__");
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const stage = (v: unknown): Stage | undefined => STAGES.find((s) => s === v);

/** Keep only known fields. */
function clean(p: Partial<FollowUp>): FollowUp {
  const prep: FollowUp["prep"] = {};
  for (const [due, tasks] of entries(p.prep)) {
    const day: Prep = {};
    for (const { key } of PREP_TASKS) {
      const a = (tasks as Prep)?.[key];
      if (a) day[key] = { who: str(a.who, 60), note: str(a.note, 300), done: a.done === true };
    }
    if (date(due)) prep[due] = day;
  }
  const contacts: FollowUp["contacts"] = {};
  for (const [ref, raw] of entries(p.contacts)) {
    const c = raw as Partial<ContactEdit>;
    contacts[str(ref, 20)] = {
      stage: stage(c.stage),
      remindOn: date(c.remindOn),
      notes: list(c.notes).map((n) => ({ at: date(n?.at) ?? "", text: str(n?.text, 500) })),
      moves: list(c.moves).flatMap((m) => (stage(m?.to) ? [{ at: date(m.at) ?? "", to: stage(m.to)! }] : [])),
    };
  }
  const choices = { ...DEFAULT_CHOICES };
  for (const k of Object.keys(NOTICE_KINDS) as NoticeKind[]) {
    const v = p.choices?.[k];
    if (typeof v === "string" && Object.hasOwn(FREQUENCIES, v)) choices[k] = v;
  }
  return { prep, contacts, choices, read: list(p.read).map((r) => str(r, 80)).slice(-200) };
}

let state = START;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = clean(JSON.parse(raw) as Partial<FollowUp>);
  } catch {
    state = START;
  }
}

export function setFollowUp(update: (s: FollowUp) => FollowUp) {
  load();
  state = update(state);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: it still works for this visit.
  }
  listeners.forEach((l) => l());
}

export const resetFollowUp = () => setFollowUp(() => START);

export function useFollowUp(): FollowUp {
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
