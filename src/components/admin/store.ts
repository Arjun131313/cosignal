"use client";

import { useSyncExternalStore } from "react";
import { ACCOUNTS, OUTCOMES, START_ADMIN, type AdminState, type AuditEntry, type Decision, type Staff } from "@/lib/admin";

/**
 * The simulated staff console's state, kept only in this browser's
 * localStorage. Nothing is sent to our servers or to anyone else.
 */
const KEY = "cosignal.admin.v1";

const str = (v: unknown, max = 1000) => String(v ?? "").slice(0, max);
const staff = (v: unknown): Staff => (v === "Reviewer B" ? "Reviewer B" : "Reviewer A");

/** Keep only known fields. */
export function cleanAdmin(p: Partial<AdminState>): AdminState {
  const KNOWN = new Set(Object.values(OUTCOMES).flatMap((o) => o.map((x) => x.key)));
  const decisions: Decision[] = (Array.isArray(p.decisions) ? p.decisions : []).filter((d) => d && KNOWN.has(String(d.outcome))).map((d) => ({ caseId: str(d.caseId, 40), outcome: str(d.outcome, 30), reason: str(d.reason), at: str(d.at, 10), by: staff(d.by) }));
  const audit: AuditEntry[] = (Array.isArray(p.audit) ? p.audit : []).map((a) => ({ at: str(a.at, 10), by: staff(a.by), action: str(a.action, 80), target: str(a.target, 40), reason: str(a.reason) }));
  const accounts: AdminState["accounts"] = {};
  for (const [k, v] of Object.entries(p.accounts ?? {})) {
    if (!v || !ACCOUNTS.some((a) => a.id === k)) continue;
    if (v.state === "proposed" || v.state === "suspended" || v.state === "active") accounts[str(k, 20)] = { state: v.state, proposedBy: v.proposedBy ? staff(v.proposedBy) : undefined, reason: v.reason ? str(v.reason) : undefined };
  }
  return { staff: staff(p.staff), decisions, accounts, audit, fictional: true };
}

let state: AdminState = START_ADMIN;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<AdminState>;
    state = p && p.fictional === true ? cleanAdmin(p) : START_ADMIN;
  } catch {
    state = START_ADMIN;
  }
}

export function setAdmin(update: (s: AdminState) => AdminState) {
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

export function resetAdmin() {
  setAdmin(() => ({ ...START_ADMIN }));
}

export function useAdmin(): AdminState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => START_ADMIN,
  );
}
