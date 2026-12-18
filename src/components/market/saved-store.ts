"use client";

import { useSyncExternalStore } from "react";

/**
 * Saved operators, favourite developments and the comparison list. Demo only:
 * kept in this browser's localStorage, never sent to our servers.
 */
export type SavedKind = "operators" | "developments" | "compare";

const KEY = "cosignal.market.v1";
export const COMPARE_LIMIT = 3;

type State = Record<SavedKind, string[]>;
const EMPTY: State = { operators: [], developments: [], compare: [] };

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
      state = {
        operators: Array.isArray(p.operators) ? p.operators.filter((s) => typeof s === "string") : [],
        developments: Array.isArray(p.developments) ? p.developments.filter((s) => typeof s === "string") : [],
        compare: Array.isArray(p.compare) ? p.compare.filter((s) => typeof s === "string").slice(0, COMPARE_LIMIT) : [],
      };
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
  if (kind === "compare" && list.length >= COMPARE_LIMIT) return "full";
  emit({ ...state, [kind]: [...list, slug] });
  return "added";
}

export function clearSaved(kind: SavedKind) {
  load();
  emit({ ...state, [kind]: [] });
}
