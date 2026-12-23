/** Codes whose own words would mean nothing to a reader. */
const SAID: Record<string, string> = {
  "mfa.enrolled": "Authenticator app set up",
  "mfa.verified": "Signed in with an authenticator app code",
  "mfa.removed": "Authenticator app removed",
  "roles.updated": "Roles changed",
  "profile.updated": "Profile changed",
};

/** Why something was done, in words. Null when the stored note says nothing the entry does not. */
export const describeReason = (reason: string | null): string | null => (reason && reason !== "totp" ? reason : null);

/** Plain words for the activity log. The database keeps short codes such as "member.suspended". */
export function describeAction(action: string): string {
  if (SAID[action]) return SAID[action];
  const words = action.replace(/^staff\./, "").replace(/[._]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Unknown";
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Where a target can be looked at. Null when staff have no page for it. */
export function targetHref(target: string | null): string | null {
  const m = target?.match(new RegExp(`^(member|deal):(${UUID})$`, "i"));
  if (!m) return null;
  return m[1].toLowerCase() === "member" ? `/admin/members/${m[2]}` : `/admin/loans/${m[2]}`;
}

export const PAGE_SIZE = 50;

/** A page number typed into the address: the id to read back from, or nothing. */
export const readBefore = (v: unknown): number | null => (typeof v === "string" && /^\d{1,15}$/.test(v) && Number(v) > 0 ? Number(v) : null);
