import type { BetaInviteRow } from "./database.types";

export type InviteStatus = "waiting" | "used" | "withdrawn" | "expired";

/** Used beats everything: someone who joined in time stays "joined" after the code's end date. */
export function inviteStatus(i: Pick<BetaInviteRow, "used_at" | "revoked_at" | "expires_at">, now: string): InviteStatus {
  if (i.used_at) return "used";
  if (i.revoked_at) return "withdrawn";
  return Date.parse(i.expires_at) <= Date.parse(now) ? "expired" : "waiting";
}
