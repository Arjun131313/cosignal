"use client";

import { useSyncExternalStore } from "react";
import { CHALLENGE_GROUNDS, EMPTY_DASH, type DashState, type InvestorKey, type SiteUpdate, type WrittenReview } from "@/lib/dashboards";

/**
 * The two demonstration dashboards share this state, kept only in this
 * browser's localStorage. Nothing is sent to our servers or to anyone else.
 */
const KEY = "cosignal.dashboards.v1";

const str = (v: unknown, max = 1000) => String(v ?? "").slice(0, max);
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Keep only known fields, so nothing unexpected (such as a rate) survives in storage. */
function clean(p: Partial<DashState>): DashState {
  const keys: Record<string, InvestorKey> = {};
  for (const [k, v] of Object.entries(p.investorKeys ?? {})) {
    if (k === "__proto__") continue;
    if (v && (v.state === "confirmed" || v.state === "disputed")) keys[str(k, 100)] = { state: v.state, at: str(v.at, 10), reason: v.reason ? str(v.reason, 500) : undefined };
  }
  const updates: SiteUpdate[] = (Array.isArray(p.updates) ? p.updates : []).map((u) => ({
    id: str(u.id, 20),
    developmentSlug: str(u.developmentSlug, 100),
    date: str(u.date, 10),
    percent: Math.min(100, Math.max(0, num(u.percent))),
    text: str(u.text),
    delayMonths: Math.min(36, Math.max(0, num(u.delayMonths))),
    corrections: Array.isArray(u.corrections) ? u.corrections.map((c) => ({ date: str(c.date, 10), text: str(c.text, 500) })) : [],
    readByInvestor: u.readByInvestor === true,
    query: u.query ? { date: str(u.query.date, 10), text: str(u.query.text, 500) } : undefined,
  }));
  const reviews: WrittenReview[] = (Array.isArray(p.reviews) ? p.reviews : [])
    .filter((r) => [1, 2, 3, 4, 5].includes(Number(r.rating)))
    .map((r) => ({
      id: str(r.id, 20),
      loanId: str(r.loanId, 20),
      operatorSlug: str(r.operatorSlug, 100),
      developmentSlug: str(r.developmentSlug, 100),
      rating: Number(r.rating) as WrittenReview["rating"],
      text: str(r.text),
      date: str(r.date, 10),
    }));
  const replies: DashState["replies"] = {};
  for (const [k, v] of Object.entries(p.replies ?? {})) if (v && k !== "__proto__") replies[str(k, 20)] = { text: str(v.text, 500), date: str(v.date, 10) };
  const enquiries: DashState["enquiries"] = {};
  for (const [k, v] of Object.entries(p.enquiries ?? {})) {
    if (k === "__proto__") continue;
    if (v && (v.status === "replied" || v.status === "declined")) enquiries[str(k, 20)] = { status: v.status, at: str(v.at, 10), reply: v.reply ? str(v.reply, 500) : undefined };
  }
  const challenges: DashState["challenges"] = {};
  for (const [k, v] of Object.entries(p.challenges ?? {})) if (v && k !== "__proto__" && (CHALLENGE_GROUNDS as readonly string[]).includes(String(v.ground))) challenges[str(k, 20)] = { ground: str(v.ground, 100), evidence: str(v.evidence, 500), at: str(v.at, 10) };
  return { investorKeys: keys, updates, reviews, replies, enquiries, challenges, next: Math.max(1, num(p.next)), fictional: true };
}

let state: DashState = EMPTY_DASH;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<DashState>;
    state = p && p.fictional === true ? clean(p) : EMPTY_DASH;
  } catch {
    state = EMPTY_DASH;
  }
}

export function setDash(update: (s: DashState) => DashState) {
  load();
  const next = update(state);
  if (next === state) return;
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: the demo still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function resetDash() {
  setDash(() => ({ ...EMPTY_DASH }));
}

export function useDash(): DashState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => EMPTY_DASH,
  );
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
