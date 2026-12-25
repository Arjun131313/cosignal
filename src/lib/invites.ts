import type { BetaInviteRow, InvitationRequestRow } from "./database.types";

export type InviteStatus = "waiting" | "used" | "withdrawn" | "replaced" | "expired";

/** Used beats everything: someone who joined in time stays "joined" after the code's end date. */
export function inviteStatus(i: Pick<BetaInviteRow, "used_at" | "revoked_at" | "expires_at"> & Partial<Pick<BetaInviteRow, "replaced_by">>, now: string): InviteStatus {
  if (i.used_at) return "used";
  if (i.replaced_by) return "replaced";
  if (i.revoked_at) return "withdrawn";
  return Date.parse(i.expires_at) <= Date.parse(now) ? "expired" : "waiting";
}

export const APPLICANT_STATES = [
  ["ready", "To answer"],
  ["unconfirmed", "Address not confirmed"],
  ["invited", "Invited, not joined"],
] as const;
export type ApplicantState = (typeof APPLICANT_STATES)[number][0];

export const applicantState = (r: Pick<InvitationRequestRow, "confirmed_at" | "invited_at">): ApplicantState => (r.invited_at ? "invited" : r.confirmed_at ? "ready" : "unconfirmed");

export type ApplicantFilter = { state?: string; side?: string; who?: string; q?: string };

/** The staff list, narrowed. `who` is a staff id, or "nobody" for applications no one looks after. */
export function filterApplicants<T extends Pick<InvitationRequestRow, "confirmed_at" | "invited_at" | "side" | "assigned_to" | "email" | "name" | "reference">>(rows: readonly T[], f: ApplicantFilter): T[] {
  const q = f.q?.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!f.state || applicantState(r) === f.state) &&
      (!f.side || r.side === f.side) &&
      (!f.who || (f.who === "nobody" ? !r.assigned_to : r.assigned_to === f.who)) &&
      (!q || [r.email, r.name, r.reference].some((v) => v.toLowerCase().includes(q))),
  );
}

/** Applications that share a name with another one. The address itself can only be there once. */
export function sharedNames(rows: readonly Pick<InvitationRequestRow, "name">[]): Set<string> {
  const seen = new Map<string, number>();
  for (const { name } of rows) if (name.trim()) seen.set(name.trim().toLowerCase(), (seen.get(name.trim().toLowerCase()) ?? 0) + 1);
  return new Set([...seen].filter(([, n]) => n > 1).map(([name]) => name));
}
