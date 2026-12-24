"use client";

import { useSyncExternalStore } from "react";
import { DEMO_PREFERENCES, REGIONS, SECURITY, STRATEGIES, STRENGTHS, preferencesProblem, type Preferences, type Strength } from "@/lib/marketplace";

/** What the demonstration investor is looking for. Kept in this browser only. */
const KEY = "cosignal.preferences.v1";

let raw: string | null = null;
let value: Preferences = DEMO_PREFERENCES;
const listeners = new Set<() => void>();

const strength = (v: unknown, fallback: Strength): Strength => (typeof v === "string" && Object.hasOwn(STRENGTHS, v) ? (v as Strength) : fallback);
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T[] => (Array.isArray(v) ? allowed.filter((a) => v.includes(a)) : []);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback);

/** Anything unreadable in storage falls back to the starting preferences, never to "no limits". */
function read(text: string | null): Preferences {
  if (!text) return DEMO_PREFERENCES;
  try {
    const p = JSON.parse(text);
    const d = DEMO_PREFERENCES;
    const out: Preferences = {
      regions: { values: pick(p.regions?.values, REGIONS), strength: strength(p.regions?.strength, d.regions.strength) },
      strategies: { values: pick(p.strategies?.values, STRATEGIES), strength: strength(p.strategies?.strength, d.strategies.strength) },
      duration: { min: num(p.duration?.min, d.duration.min), max: num(p.duration?.max, d.duration.max), strength: strength(p.duration?.strength, d.duration.strength) },
      amount: { value: num(p.amount?.value, d.amount.value), strength: strength(p.amount?.strength, d.amount.strength) },
      leverage: { value: num(p.leverage?.value, d.leverage.value), strength: strength(p.leverage?.strength, d.leverage.strength) },
      security: { values: pick(p.security?.values, SECURITY), strength: strength(p.security?.strength, d.security.strength) },
      experience: { value: num(p.experience?.value, d.experience.value), strength: strength(p.experience?.strength, d.experience.strength) },
    };
    return preferencesProblem(out) ? d : out;
  } catch {
    return DEMO_PREFERENCES;
  }
}

function snapshot(): Preferences {
  let now: string | null = raw;
  try {
    now = window.localStorage.getItem(KEY);
  } catch {
    // Storage is blocked. Keep what this visit already has.
  }
  if (now !== raw) {
    raw = now;
    value = read(now);
  }
  return value;
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, snapshot, () => DEMO_PREFERENCES);
}

export function savePreferences(p: Preferences | null) {
  value = p ?? DEMO_PREFERENCES;
  const text = p ? JSON.stringify(p) : null;
  try {
    if (text) window.localStorage.setItem(KEY, text);
    else window.localStorage.removeItem(KEY);
    raw = text;
  } catch {
    // Full or blocked storage: the choice still works until the page closes.
  }
  listeners.forEach((l) => l());
}
