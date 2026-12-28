"use client";

import { useSyncExternalStore } from "react";

/**
 * Saved operators, favourite developments and the comparison list. Demo only:
 * kept in this browser's localStorage, never sent to our servers.
 */
export type SavedKind = "operators" | "developments" | "compare" | "compareDevs" | "searches" | "viewed" | "typed";
const KINDS: SavedKind[] = ["operators", "developments", "compare", "compareDevs", "searches", "viewed", "typed"];
/** How many of each we keep. Recently viewed drops the oldest; the others refuse and say so. */
const LIMITS: Partial<Record<SavedKind, number>> = { compare: 4, compareDevs: 4, searches: 20, viewed: 12, typed: 5 };

const KEY = "cosignal.market.v1";
export const COMPARE_LIMIT = LIMITS.compare!;

type State = Record<SavedKind, string[]>;
const EMPTY: State = { operators: [], developments: [], compare: [], compareDevs: [], searches: [], viewed: [], typed: [] };

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<State>;
      const read = (k: SavedKind) => (Array.isArray(p[k]) ? p[k].filter((x) => typeof x === "string").slice(0, LIMITS[k]) : []);
      state = Object.fromEntries(KINDS.map((k) => [k, read(k)])) as State;
    }
  } catch {
    state = EMPTY;
  }
}

function emit(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage may be full or blocked (private browsing). The demo still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() {
  load();
  return state;
}

export function useSaved(): State {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function toggleSaved(kind: SavedKind, slug: string): "added" | "removed" | "full" {
  load();
  const list = state[kind];
  if (list.includes(slug)) {
    emit({ ...state, [kind]: list.filter((s) => s !== slug) });
    return "removed";
  }
  if (list.length >= (LIMITS[kind] ?? Infinity)) return "full";
  emit({ ...state, [kind]: [...list, slug] });
  return "added";
}

export function clearSaved(kind: SavedKind) {
  load();
  emit({ ...state, [kind]: [] });
}

/** Replaces a whole list, for a comparison opened from a link. */
export function setSaved(kind: SavedKind, slugs: string[]) {
  load();
  emit({ ...state, [kind]: Array.from(new Set(slugs)).slice(0, LIMITS[kind]) });
}

/** Newest first. Looking at the same page again moves it to the front. */
export function recordViewed(item: string) {
  load();
  if (state.viewed[0] === item) return;
  emit({ ...state, viewed: [item, ...state.viewed.filter((x) => x !== item)].slice(0, LIMITS.viewed) });
}

/** The last few searches this browser made, newest first, offered again when the search box is opened. */
export function recordTyped(q: string) {
  const words = q.trim().replace(/\s+/g, " ").slice(0, 80);
  if (words.length < 2) return;
  load();
  if (state.typed[0] === words) return;
  emit({ ...state, typed: [words, ...state.typed.filter((x) => x.toLowerCase() !== words.toLowerCase())].slice(0, LIMITS.typed) });
}
