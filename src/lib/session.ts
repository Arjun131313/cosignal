import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { memberRedirect, signInRedirect, type AalLevel } from "./access";
import type { MemberRole, StaffRole } from "./database.types";
import { ACTIVE_ROLE_COOKIE, normaliseRoles, resolveActiveRole } from "./roles";
import { isStaffRole } from "./roles";
import { createClient, type ServerSupabase } from "./supabase/server";

export type SessionContext = {
  userId: string;
  email: string | null;
  fullName: string;
  roles: MemberRole[];
  staffRoles: StaffRole[];
  activeRole: MemberRole | null;
  currentLevel: AalLevel;
  nextLevel: AalLevel;
  suspended: boolean;
};

/**
 * Data access layer: the one place that reads who is signed in. Cached per
 * request. Returns null when signed out or when Supabase is not configured.
 */
export const getSession = cache(async (): Promise<{ supabase: ServerSupabase; ctx: SessionContext } | null> => {
  // Always read the request first, so protected pages are rendered per request
  // (never prerendered), whether or not Supabase is configured.
  const cookieStore = await cookies();
  // Supabase compares the session's expiry with the clock. Without this, a prefetch
  // that is still prerendering stops there and logs an error for every link on screen.
  await io();
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: userData, error } = await supabase.auth.getUser();
  const user = userData?.user;
  if (error || !user) return null;

  const [profileRes, rolesRes, staffRes, aalRes, suspendedRes] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("member_roles").select("role").eq("user_id", user.id),
    supabase.from("staff_roles").select("role").eq("user_id", user.id),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.rpc("my_suspension"),
  ]);

  const roles = normaliseRoles((rolesRes.data ?? []).map((r) => r.role));
  const staffRoles = (staffRes.data ?? []).map((r) => r.role).filter(isStaffRole);
  const metaName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "";

  return {
    supabase,
    ctx: {
      userId: user.id,
      email: user.email ?? null,
      fullName: profileRes.data?.full_name || metaName || "",
      roles,
      staffRoles,
      activeRole: resolveActiveRole(roles, cookieStore.get(ACTIVE_ROLE_COOKIE)?.value),
      currentLevel: aalRes.data?.currentLevel ?? null,
      nextLevel: aalRes.data?.nextLevel ?? null,
      suspended: Boolean(suspendedRes.data),
    },
  };
});

/**
 * Use at the top of every protected page and server action. Redirects to
 * sign-in, onboarding, two-step sign-in or away from /admin as needed.
 */
export async function requireMember(path: string) {
  const session = await getSession();
  if (!session) redirect(signInRedirect(path));
  const to = memberRedirect({ path, ...session.ctx });
  if (to) redirect(to);
  return session;
}
