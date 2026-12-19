/**
 * Phase 8: a SIMULATED staff console for the demonstration. Fictional cases
 * only. The rules mirror the real staff tools:
 * - every decision needs a written reason and is added to an append-only log;
 * - a closed case cannot be decided again, and nothing is deleted;
 * - integrity flags are "cleared" or "kept as self-reported", never fraud;
 * - staff do not decide who is right in a dispute, and the dispute stays on
 *   the record whatever happens next;
 * - a suspension needs two different staff members: one proposes, another
 *   confirms;
 * - staff never read private messages or open investor documents here.
 */

import { FLAG_LABELS } from "@/lib/integrity";

export type CaseKind = "listing" | "director" | "integrity" | "dispute" | "complaint";

export type AdminCase = {
  id: string;
  kind: CaseKind;
  opened: string;
  subject: string;
  summary: string;
  /** What staff can see. Never message text or investor documents. */
  evidence: string[];
};

export type Staff = "Reviewer A" | "Reviewer B";

export type Outcome = { key: string; label: string; closes: boolean; tone?: "bad" };

export const KIND_LABELS: Record<CaseKind, string> = {
  listing: "Listings to check before publishing",
  director: "Director matches",
  integrity: "Track record reviews",
  dispute: "Disputes",
  complaint: "Complaints",
};

export const OUTCOMES: Record<CaseKind, Outcome[]> = {
  listing: [
    { key: "approved", label: "Publish on the marketplace", closes: true },
    { key: "changes", label: "Send back for changes", closes: true, tone: "bad" },
  ],
  director: [
    { key: "confirmed", label: "Confirm it is the same person", closes: true },
    { key: "not_matched", label: "Not the same person", closes: true, tone: "bad" },
  ],
  integrity: [
    { key: "cleared", label: "Clear the flag", closes: true },
    { key: "upheld", label: "Keep as self-reported", closes: true, tone: "bad" },
  ],
  dispute: [
    { key: "noted", label: "Add a staff note", closes: false },
    { key: "resolved", label: "Record what both sides agreed (the dispute stays on the record)", closes: true },
  ],
  complaint: [
    { key: "acknowledged", label: "Acknowledge", closes: false },
    { key: "closed", label: "Close with a written response", closes: true },
  ],
};

export type Decision = { caseId: string; outcome: string; reason: string; at: string; by: Staff };

export type AccountState = "active" | "proposed" | "suspended";
export type Account = { id: string; name: string; side: "Operator" | "Investor"; joined: string };
export type AccountRecord = { state: AccountState; proposedBy?: Staff; reason?: string };

export type AuditEntry = { at: string; by: Staff; action: string; target: string; reason: string };

export type AdminState = {
  staff: Staff;
  decisions: Decision[];
  accounts: Record<string, AccountRecord>;
  audit: AuditEntry[];
  fictional: true;
};

export const START_ADMIN: AdminState = { staff: "Reviewer A", decisions: [], accounts: {}, audit: [], fictional: true };

/* ------------------------------------------------------------------ */
/* Fictional cases                                                     */
/* ------------------------------------------------------------------ */

export const SEEDED_CASES: AdminCase[] = [
  {
    id: "LST-204",
    kind: "listing",
    opened: "2026-12-17",
    subject: "Gorsedene Property Ltd: two-flat conversion, Hull",
    summary: "New listing waiting for a wording and completeness check before it is published. This is not a review of the project or the operator.",
    evidence: ["Cost lines add up to the amount sought (arithmetic only; costs not checked)", "Planning reference supplied, not checked with the council (fictional)", "Wording check: no rate, return or guarantee found"],
  },
  {
    id: "DIR-118",
    kind: "director",
    opened: "2026-12-14",
    subject: "Saltmere Property Ltd: director name match",
    summary: "The member's name partly matches a current director on the Companies House record (fictional). Shown in amber to members until staff decide.",
    evidence: ["Profile name: Jo Penhallow", "Director on record: Joanna R. Penhallow, appointed 2021", "Date of birth month and year match (from the identity provider, simulated)"],
  },
  {
    id: "INT-031",
    kind: "integrity",
    opened: "2026-12-12",
    subject: `Brackenwold Developments Ltd: ${FLAG_LABELS.fast_repayment.label.toLowerCase()}`,
    summary: FLAG_LABELS.fast_repayment.why,
    evidence: ["Start recorded 2 October 2026, repaid confirmed 21 October 2026", "Both sides confirmed every step", "Members see only “under review”"],
  },
  {
    id: "INT-029",
    kind: "integrity",
    opened: "2026-12-08",
    subject: `Copperwick Estates Ltd: ${FLAG_LABELS.shared_surname.label.toLowerCase()}`,
    summary: FLAG_LABELS.shared_surname.why,
    evidence: ["Operator and investor profiles share a surname", "No other check fired", "Members see only “under review”"],
  },
  {
    id: "DSP-077",
    kind: "dispute",
    opened: "2026-12-05",
    subject: "Harbourline Developments Ltd: “Works complete” disputed",
    summary: "The investor says snagging was still open. The milestone shows as disputed on both records.",
    evidence: ["Operator confirmed 28 November 2026", "Investor disputed 2 December 2026: “Snagging list still open, see photos”", "Staff cannot read the private messages between them"],
  },
  {
    id: "CMP-012",
    kind: "complaint",
    opened: "2026-12-16",
    subject: "Complaint from an investor about late construction updates",
    summary: "An investor says Fenmarsh Homes Ltd posted no update for nine weeks.",
    evidence: ["Last update recorded 9 October 2026", "No delay recorded by the operator", "Complaint received through the support form (simulated)"],
  },
  {
    id: "CMP-011",
    kind: "complaint",
    opened: "2026-12-10",
    subject: "Complaint from an operator about a review",
    summary: "Wyndle & Hart Ltd says a review is unfair and asks for it to be removed.",
    evidence: ["Review left on a repaid loan confirmed by both", "Reviews cannot be removed for being negative; the operator can reply", "Review text contains no personal data or abuse"],
  },
];

export const ACCOUNTS: Account[] = [
  { id: "ACC-OP-11", name: "Fenmarsh Homes Ltd", side: "Operator", joined: "2025-04-02" },
  { id: "ACC-OP-07", name: "Copperwick Estates Ltd", side: "Operator", joined: "2024-11-19" },
  { id: "ACC-IN-42", name: "Investor INV-5R8", side: "Investor", joined: "2026-10-03" },
];

/** Dynamic cases from the rest of the demonstration in this browser. */
export function liveCases(input: { disputes: { loanId: string; label: string; reason?: string; at: string }[]; listings: { ref: string; title: string; submittedOn: string }[] }): AdminCase[] {
  return [
    ...input.disputes.map((d) => ({
      id: `DSP-${d.loanId}`,
      kind: "dispute" as const,
      opened: d.at,
      subject: `Your demonstration: “${d.label}” disputed on loan ${d.loanId}`,
      summary: "Recorded on the investor dashboard in this browser. The milestone shows as disputed on both records.",
      evidence: [d.reason ? `Investor's reason: “${d.reason}”` : "The investor gave no reason", "Staff cannot read the private messages between them"],
    })),
    ...input.listings.map((l) => ({
      id: `LST-${l.ref}`,
      kind: "listing" as const,
      opened: l.submittedOn,
      subject: `Your demonstration listing: ${l.title || "Untitled"}`,
      summary: "Submitted from the listing form in this browser.",
      evidence: ["Wording check ran when it was submitted"],
    })),
  ];
}

/* ------------------------------------------------------------------ */
/* Decisions                                                           */
/* ------------------------------------------------------------------ */

export const decisionsFor = (s: AdminState, caseId: string) => s.decisions.filter((d) => d.caseId === caseId);

export function caseClosed(s: AdminState, c: AdminCase): boolean {
  return decisionsFor(s, c.id).some((d) => OUTCOMES[c.kind].find((o) => o.key === d.outcome)?.closes);
}

export function reasonProblem(reason: string): string | null {
  return reason.trim().length < 10 ? "Give your reason in a sentence (at least 10 characters). It is kept permanently." : null;
}

export function decide(s: AdminState, c: AdminCase, outcome: string, reason: string, at: string): AdminState {
  const o = OUTCOMES[c.kind].find((x) => x.key === outcome);
  if (!o || caseClosed(s, c) || reasonProblem(reason)) return s;
  if (c.kind === "complaint" && outcome === "acknowledged" && decisionsFor(s, c.id).some((d) => d.outcome === "acknowledged")) return s;
  const r = reason.trim().slice(0, 1000);
  return {
    ...s,
    decisions: [...s.decisions, { caseId: c.id, outcome, reason: r, at, by: s.staff }],
    audit: [...s.audit, { at, by: s.staff, action: o.label, target: c.id, reason: r }],
  };
}

/* ------------------------------------------------------------------ */
/* Suspensions: two different staff members                            */
/* ------------------------------------------------------------------ */

export const accountRecord = (s: AdminState, id: string): AccountRecord => s.accounts[id] ?? { state: "active" };

export function proposeSuspension(s: AdminState, id: string, reason: string, at: string): AdminState {
  if (!ACCOUNTS.some((a) => a.id === id) || accountRecord(s, id).state !== "active" || reasonProblem(reason)) return s;
  const r = reason.trim().slice(0, 1000);
  return {
    ...s,
    accounts: { ...s.accounts, [id]: { state: "proposed", proposedBy: s.staff, reason: r } },
    audit: [...s.audit, { at, by: s.staff, action: "Proposed a suspension", target: id, reason: r }],
  };
}

export function secondReviewProblem(s: AdminState, id: string): string | null {
  const rec = accountRecord(s, id);
  if (rec.state !== "proposed") return "There is no proposed suspension to confirm.";
  if (rec.proposedBy === s.staff) return "A suspension needs a second staff member. Switch to the other reviewer to confirm it.";
  return null;
}

export function confirmSuspension(s: AdminState, id: string, at: string): AdminState {
  if (secondReviewProblem(s, id)) return s;
  const rec = accountRecord(s, id);
  return {
    ...s,
    accounts: { ...s.accounts, [id]: { ...rec, state: "suspended" } },
    audit: [...s.audit, { at, by: s.staff, action: "Confirmed the suspension (second reviewer)", target: id, reason: rec.reason ?? "" }],
  };
}

/** Ends a proposal or a suspension. The history stays in the log. */
export function reinstate(s: AdminState, id: string, reason: string, at: string): AdminState {
  const was = accountRecord(s, id).state;
  if (was === "active" || reasonProblem(reason)) return s;
  const r = reason.trim().slice(0, 1000);
  return {
    ...s,
    accounts: { ...s.accounts, [id]: { state: "active" } },
    audit: [...s.audit, { at, by: s.staff, action: was === "proposed" ? "Withdrew the suspension proposal" : "Reinstated the account", target: id, reason: r }],
  };
}

/* ------------------------------------------------------------------ */
/* Analytics                                                           */
/* ------------------------------------------------------------------ */

export function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));
}

export function queueStats(s: AdminState, cases: AdminCase[], today: string) {
  const open = cases.filter((c) => !caseClosed(s, c));
  const byKind = (Object.keys(KIND_LABELS) as CaseKind[]).map((k) => ({
    kind: k,
    label: KIND_LABELS[k],
    open: open.filter((c) => c.kind === k).length,
    closed: cases.filter((c) => c.kind === k && caseClosed(s, c)).length,
  }));
  const ages = open.map((c) => daysBetween(c.opened, today)).sort((a, b) => a - b);
  const oldest = ages.at(-1) ?? 0;
  const unacknowledged = cases.filter((c) => c.kind === "complaint" && !decisionsFor(s, c.id).length).length;
  return { open: open.length, closed: cases.length - open.length, byKind, oldest, unacknowledged, suspended: ACCOUNTS.filter((a) => accountRecord(s, a.id).state === "suspended").length };
}
