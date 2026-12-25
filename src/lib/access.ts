import { SUPPORT_PAGES } from "./app-menu";
import type { MemberRole, StaffRole } from "./database.types";
import { rolesRequireAal2 } from "./roles";

/**
 * Pure access decisions, kept free of Next.js and Supabase so they can be
 * unit tested. Pages and server actions call these with facts read from the
 * session, then redirect to whatever they return.
 */

export type AalLevel = "aal1" | "aal2" | (string & {}) | null | undefined;

export const SECURITY_PATH = "/app/account/security";
export const DATA_PATH = "/app/account/data";
export const SUSPENDED_PATH = "/account-suspended";
export const ONBOARDING_PATH = "/app/onboarding";
export const SIGN_IN_PATH = "/sign-in";

export const UPDATE_PASSWORD_PATH = "/update-password";

/** Someone with two-step sign-in must enter a code before the password can change, then comes back to finish. */
export function updatePasswordVerifyPath(): string {
  return `${SECURITY_PATH}?step=verify&next=${encodeURIComponent(UPDATE_PASSWORD_PATH)}`;
}

export function isProtectedPath(pathname: string): boolean {
  return (
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/operators/") ||
    pathname === "/operators"
  );
}

/** Only allow same-site relative paths as a "next" destination (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/app"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // Browsers drop tabs and newlines from addresses, so "/<tab>/evil.example" becomes "//evil.example".
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  // Last word to the URL parser: whatever it makes of the path must still be this site.
  try {
    if (new URL(next, "https://same-site.invalid").origin !== "https://same-site.invalid") return fallback;
  } catch {
    return fallback;
  }
  return next;
}

/**
 * The "next" page from the sign-in page's own address, sent by the browser as
 * the Referer header. Used when the form was posted before the page finished
 * loading and its hidden field is still empty. Only a same-site /sign-in
 * address counts; the result still goes through safeNextPath.
 */
export function nextFromReferer(referer: string | null | undefined, host: string | null | undefined): string | null {
  if (!referer || !host) return null;
  try {
    const url = new URL(referer);
    if (url.host !== host || url.pathname !== SIGN_IN_PATH) return null;
    return url.searchParams.get("next");
  } catch {
    return null;
  }
}

export function signInRedirect(pathname: string, search = ""): string {
  const next = encodeURIComponent(`${pathname}${search}`);
  return `${SIGN_IN_PATH}?next=${next}`;
}

export type AalInput = {
  path: string;
  roles: readonly MemberRole[];
  currentLevel: AalLevel;
  nextLevel: AalLevel;
};

/**
 * Decides whether two-step sign-in must be completed before showing `path`.
 * - The security page itself is always reachable, so people can enrol.
 * - Anyone who has enrolled a factor (nextLevel aal2) must verify it each session.
 * - Operators, staff and everything under /admin require aal2; without a factor they are sent to enrol.
 */
export function aalRedirect({ path, roles, currentLevel, nextLevel, staff }: AalInput & { staff?: boolean }): string | null {
  if (path === SECURITY_PATH || path.startsWith(`${SECURITY_PATH}?`) || path.startsWith(`${SECURITY_PATH}/`)) return null;
  if (currentLevel === "aal2") return null;
  const next = encodeURIComponent(path);
  if (nextLevel === "aal2") return `${SECURITY_PATH}?step=verify&next=${next}`;
  const required = path === "/admin" || path.startsWith("/admin/") || rolesRequireAal2(roles) || Boolean(staff);
  if (required) return `${SECURITY_PATH}?step=enrol&next=${next}`;
  return null;
}

export type MemberAccessInput = AalInput & { staffRoles: readonly StaffRole[]; suspended?: boolean };

/**
 * Full decision for a signed-in member: staff gate for /admin, onboarding
 * when no role is chosen yet, then two-step sign-in.
 */
export function memberRedirect(input: MemberAccessInput): string | null {
  const { path, roles, staffRoles } = input;
  const isAdminPath = path === "/admin" || path.startsWith("/admin/");
  // The database already refuses a suspended member everything; this says why.
  if (input.suspended) return SUSPENDED_PATH;
  if (isAdminPath && staffRoles.length === 0) return "/app";
  const aal = aalRedirect({ ...input, staff: staffRoles.length > 0 });
  if (aal) return aal;
  if (isAdminPath && staffRoles.every((r) => r === "support") && !(SUPPORT_PAGES as readonly string[]).includes(path)) return "/admin";
  // Staff logins never hold member roles (enforced in the database), so member pages send them to /admin.
  if (staffRoles.length > 0 && !isAdminPath && !path.startsWith(SECURITY_PATH)) return "/admin";
  const exempt = isAdminPath || path.startsWith(ONBOARDING_PATH) || path.startsWith(SECURITY_PATH) || path.startsWith(DATA_PATH);
  if (!exempt && roles.length === 0) return ONBOARDING_PATH;
  return null;
}
