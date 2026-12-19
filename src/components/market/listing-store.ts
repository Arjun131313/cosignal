"use client";

import { useSyncExternalStore } from "react";
import { EMPTY_DRAFT, EXAMPLE_DRAFT, type ListingDraft } from "@/lib/marketplace/listing-draft";

/**
 * The operator's demonstration listings, kept only in this browser's
 * localStorage. Nothing is published or sent to our servers.
 */
export type SubmittedListing = { ref: string; submittedOn: string; draft: ListingDraft };
export type ListingState = { draft: ListingDraft; submitted: SubmittedListing[] };

const KEY = "cosignal.listings.v1";
const START: ListingState = { draft: EXAMPLE_DRAFT, submitted: [] };

let state: ListingState = START;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<ListingState>;
    state = {
      draft: { ...EMPTY_DRAFT, ...(p.draft ?? {}) },
      submitted: Array.isArray(p.submitted) ? p.submitted.map((x) => ({ ...x, draft: { ...EMPTY_DRAFT, ...x.draft } })) : [],
    };
  } catch {
    state = START;
  }
}

export function setListings(update: (s: ListingState) => ListingState) {
  load();
  state = update(state);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: the demo still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function resetListings() {
  setListings(() => START);
}

export function useListings(): ListingState {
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
