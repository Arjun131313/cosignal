"use client";

import { useSyncExternalStore } from "react";
import { cleanAssumptions, type Assumptions } from "@/lib/marketplace";

/** A visitor's own saved tests. Private: kept in this browser, never sent to us or shown to an operator. */
export type SavedTest = { id: number; slug: string; name: string; a: Assumptions };

const KEY = "cosignal.scenarios.v1";
export const TESTS_PER_LISTING = 5;
const EMPTY: SavedTest[] = [];

let state = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const p: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(p)) state = p.filter((t) => t?.a && typeof t.name === "string" && typeof t.slug === "string").map((t, n) => ({ id: n + 1, slug: t.slug, name: t.name.slice(0, 60), a: cleanAssumptions(t.a) }));
  } catch {
    state = EMPTY;
  }
}

function set(next: SavedTest[]) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: it still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function saveProblem(tests: readonly SavedTest[], slug: string, name: string): string | null {
  const mine = tests.filter((t) => t.slug === slug);
  if (!name.trim()) return "Give this test a name, so you can tell it apart later.";
  if (mine.some((t) => t.name.toLowerCase() === name.trim().toLowerCase())) return "You already have a test with that name here.";
  if (mine.length >= TESTS_PER_LISTING) return `You can keep ${TESTS_PER_LISTING} tests for each development. Remove one first.`;
  return null;
}

export function saveTest(slug: string, name: string, a: Assumptions) {
  load();
  if (saveProblem(state, slug, name)) return;
  set([...state, { id: Math.max(0, ...state.map((t) => t.id)) + 1, slug, name: name.trim().slice(0, 60), a: cleanAssumptions(a) }]);
}

export function removeTest(id: number) {
  load();
  set(state.filter((t) => t.id !== id));
}

export function useSavedTests(): SavedTest[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}
