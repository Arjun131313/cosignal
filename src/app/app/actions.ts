"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ACTIVE_ROLE_COOKIE, diffRoles, isMemberRole, keepsOperatorRole, normaliseRoles } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { fieldErrorsFrom, profileSchema, rolesSchema, type FormState } from "@/lib/validation";

export async function saveRolesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/onboarding");
  const parsed = rolesSchema.safeParse({ roles: formData.getAll("roles").map(String) });
  if (!parsed.success) return { ok: false, message: "Choose at least one role.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const chosen = normaliseRoles(parsed.data.roles);
  const { add, remove } = diffRoles(ctx.roles, chosen);

  if (remove.includes("operator")) {
    const { count, error } = await supabase.from("my_deals").select("id", { count: "exact", head: true }).eq("my_side", "operator").eq("status", "active");
    if (error) return { ok: false, message: "We could not save your roles. Please try again." };
    if (keepsOperatorRole(remove, count ?? 0))
      return { ok: false, message: "You have loan records as an operator, so that role stays on. Your track record, delays and disputes included, must stay visible." };
  }
  if (add.length) {
    const { error } = await supabase.from("member_roles").insert(add.map((role) => ({ user_id: ctx.userId, role })));
    if (error?.code === "42501" && add.includes("operator"))
      return { ok: false, message: "Your account was opened by an investor invitation, so it cannot also be an operator account. Operators need an invitation from us." };
    if (error) return { ok: false, message: "We could not save your roles. Please try again." };
  }
  if (remove.length) {
    const { error } = await supabase.from("member_roles").delete().eq("user_id", ctx.userId).in("role", remove);
    if (error) return { ok: false, message: "We could not remove a role. Please try again." };
  }
  await supabase.rpc("log_event", { action: "roles.updated", target: `user:${ctx.userId}`, reason: `roles=${chosen.join(",")}` });
  revalidatePath("/app", "layout");
  // Navigate from the browser rather than redirect() here: a redirect renders the next page
  // inside this same request, where the session read before the insert is still
  // cached, so a new member would be sent straight back to onboarding.
  // Operators must set up two-step sign-in; /app/start sends them there when needed.
  return { ok: true, message: "Roles saved.", redirectTo: "/app/start" };
}

export async function setActiveRoleAction(formData: FormData) {
  const { ctx } = await requireMember("/app");
  const role = String(formData.get("role") ?? "");
  if (isMemberRole(role) && ctx.roles.includes(role)) {
    (await cookies()).set(ACTIVE_ROLE_COOKIE, role, { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
  }
  revalidatePath("/app", "layout");
}

export async function saveProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/profile");
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    country: String(formData.get("country") ?? ""),
    location: String(formData.get("location") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  };
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, country: parsed.data.country, location: parsed.data.location, bio: parsed.data.bio })
    .eq("id", ctx.userId);
  if (error) return { ok: false, message: "We could not save your profile. Please try again.", values: raw };
  await supabase.rpc("log_event", { action: "profile.updated", target: `user:${ctx.userId}`, reason: "member edited own profile" });
  revalidatePath("/app", "layout");
  return { ok: true, message: "Profile saved.", values: raw };
}
