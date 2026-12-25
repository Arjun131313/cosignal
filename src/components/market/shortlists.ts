"use client";

import { useSyncExternalStore } from "react";

/**
 * Named shortlists for saved operators and developments, such as "To call".
 * Each saved item sits in one list or none. Kept in this browser only.
 */
export type Shortlists = { names: string[]; of: Record<string, string> };

const KEY = "cosignal.shortlists.v1";
export const MAX_LISTS = 10;
const EMPTY: Shortlists = { names: [], of: {} };

/** Anything unexpected in storage is dropped, so an old or edited copy cannot break the page. */
export function readShortlists(raw: string | null): Shortlists {
  try {
    const p = JSON.parse(raw ?? "") as Partial<Shortlists>;
    const names = Array.isArray(p.names) ? p.names.filter((n): n is string => typeof n === "string" && n.length > 0).slice(0, MAX_LISTS) : [];
    const of = Object.fromEntries(Object.entries(p.of ?? {}).filter(([, n]) => names.includes(n)));
    return { names, of };
  } catch {
    return EMPTY;
  }
}

export function addList(s: Shortlists, name: string): Shortlists | string {
  const n = name.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!n) return "Give the shortlist a name.";
  if (s.names.some((x) => x.toLowerCase() === n.toLowerCase())) return "You already have a shortlist with that name.";
  if (s.names.length >= MAX_LISTS) return `You can have ${MAX_LISTS} shortlists. Remove one first.`;
  return { ...s, names: [...s.names, n] };
}

/** The saved items stay saved. Only the list goes. */
export function removeList(s: Shortlists, name: string): Shortlists {
  return { names: s.names.filter((n) => n !== name), of: Object.fromEntries(Object.entries(s.of).filter(([, n]) => n !== name)) };
}

export function putIn(s: Shortlists, item: string, name: string): Shortlists {
  const of = { ...s.of };
  if (s.names.includes(name)) of[item] = name;
  else delete of[item];
  return { ...s, of };
}

let state = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function snapshot() {
  if (!loaded) {
    loaded = true;
    try {
      state = readShortlists(window.localStorage.getItem(KEY));
    } catch {
      state = EMPTY;
    }
  }
  return state;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    loaded = false;
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export const useShortlists = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);

export function saveShortlists(next: Shortlists) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage may be blocked. The lists still work for this visit.
  }
  listeners.forEach((l) => l());
}
