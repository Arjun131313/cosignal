"use client";

import { useSyncExternalStore } from "react";
import { EMPTY_INVESTOR, EMPTY_OPERATOR, type InvestorState, type OperatorState, type Side } from "@/lib/onboarding";

/**
 * Demonstration sign-up progress, kept only in this browser's localStorage.
 * Nothing is sent to our servers or to any provider.
 */
export type JoinState = { side: Side | null; step: number; investor: InvestorState; operator: OperatorState };

const KEY = "cosignal.onboarding.v1";
export const START: JoinState = {
  side: null,
  step: 0,
  // Fictional names are filled in so nobody types their own details into a demo.
  investor: { ...EMPTY_INVESTOR, name: "Sam Ellery (fictional)" },
  operator: {
    ...EMPTY_OPERATOR,
    name: "Alex Tester",
    companyNumber: "ZZ000001",
    references: [
      { role: "Solicitor", name: "Morgan Hale (fictional)" },
      { role: "Accountant", name: "Priya Okafor (fictional)" },
    ],
  },
};

let state: JoinState = START;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<JoinState>;
      state = {
        side: p.side === "investor" || p.side === "operator" ? p.side : null,
        step: typeof p.step === "number" && p.step >= 0 ? p.step : 0,
        investor: { ...START.investor, ...(p.investor ?? {}), discoverable: p.investor?.discoverable === true },
        operator: { ...START.operator, ...(p.operator ?? {}) },
      };
    }
  } catch {
    state = START;
  }
}

export function setJoin(update: (s: JoinState) => JoinState) {
  load();
  state = update(state);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private browsing: the demo still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function resetJoin() {
  setJoin(() => START);
}

export function useJoin(): JoinState {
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
