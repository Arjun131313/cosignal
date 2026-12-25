"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { nextFromReferer, safeNextPath, updatePasswordVerifyPath } from "@/lib/access";
import { isSupabaseConfigured, siteUrl } from "@/lib/env";
import { HUMAN_CHECK_FAILED, humanToken } from "@/lib/human-check";
import { invitationWords } from "@/lib/invitation-state";
import { createClient } from "@/lib/supabase/server";
import {
  fieldErrorsFrom,
  newPasswordSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
  type FormState,
} from "@/lib/validation";

const NOT_CONFIGURED: FormState = {
  ok: false,
  message: "Accounts are switched off because Supabase is not configured yet. Your details were not sent anywhere.",
};

async function origin() {
  const h = await headers();
  const o = h.get("origin");
  return siteUrl(o ?? undefined);
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    inviteCode: String(formData.get("inviteCode") ?? ""),
    terms: formData.get("terms") ?? undefined,
  };
  const role = formData.get("role") === "operator" ? "operator" : "investor";
  const values = { fullName: raw.fullName, email: raw.email, inviteCode: raw.inviteCode };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  if (!isSupabaseConfigured()) return { ...NOT_CONFIGURED, values };
  const human = humanToken(formData);
  if (human.waiting) return { ...human.waiting, values };

  const supabase = (await createClient())!;
  // A clear answer for a mistyped code. The database checks the code again when it creates the login.
  const [{ data: invited, error: inviteError }, { data: invitation, error: stateError }] = await Promise.all([
    supabase.rpc("can_sign_up", { p_code: parsed.data.inviteCode }),
    supabase.rpc("invitation_state", { p_code: parsed.data.inviteCode, p_email: parsed.data.email }),
  ]);
  if (inviteError || stateError) return { ok: false, message: "We could not check your invitation just now. Please try again in a few minutes.", values };
  if (parsed.data.inviteCode && !["ready", "unknown"].includes(invitation.state)) {
    const { title, text } = invitationWords(invitation);
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: { [invitation.state === "wrong_email" ? "email" : "inviteCode"]: [`${title}. ${text}`] }, values };
  }
  if (!invited)
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: { inviteCode: ["That code is not valid, has been used, or has expired. Check it, or ask the person who invited you for a new one."] },
      values,
    };
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      captchaToken: human.token,
      data: { full_name: parsed.data.fullName, invite_code: parsed.data.inviteCode, role },
      emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent("/app/start")}`,
    },
  });
  if (error) {
    if (error.code === "captcha_failed") return { ok: false, message: HUMAN_CHECK_FAILED, values };
    // Do not reveal whether an account already exists.
    if (error.code === "weak_password") return { ok: false, message: "Choose a stronger password.", fieldErrors: { password: [error.message] }, values };
    return { ok: false, message: "We could not create your account just now. Please try again in a few minutes.", values };
  }
  return { ok: true, message: "Check your email", values: { email: parsed.data.email } };
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") };
  const h = await headers();
  const posted = String(formData.get("next") ?? "");
  const next = safeNextPath(posted || nextFromReferer(h.get("referer"), h.get("host")));
  const values = { email: raw.email };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  if (!isSupabaseConfigured()) return { ...NOT_CONFIGURED, values };
  const human = humanToken(formData);
  if (human.waiting) return { ...human.waiting, values };

  const supabase = (await createClient())!;
  const { error } = await supabase.auth.signInWithPassword({ ...parsed.data, options: { captchaToken: human.token } });
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, message: "Please confirm your email address first. Check your inbox for our link, or ask for it again below.", values };
    if (error.code === "invalid_credentials") return { ok: false, message: "That email and password do not match an account.", values };
    if (error.code === "captcha_failed") return { ok: false, message: HUMAN_CHECK_FAILED, values };
    // Anything else (network failure, rate limit, outage) is not the member's fault: say so rather than blame their password.
    return { ok: false, message: "We could not sign you in just now. Please try again in a few minutes.", values };
  }
  redirect(next);
}

export async function resetRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? "") };
  const parsed = resetRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  if (!isSupabaseConfigured()) return { ...NOT_CONFIGURED, values: raw };
  const human = humanToken(formData);
  if (human.waiting) return { ...human.waiting, values: raw };

  const supabase = (await createClient())!;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    captchaToken: human.token,
    redirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent("/update-password")}`,
  });
  // Decided before Supabase looks the address up, so it says nothing about the account.
  if (error?.code === "captcha_failed") return { ok: false, message: HUMAN_CHECK_FAILED, values: raw };
  // Same answer whether or not the account exists.
  return { ok: true, message: "If an account uses that address, we have emailed a link to choose a new password. Nothing after a few minutes? Look in your spam folder, then try again." };
}

/** A new confirmation link, for somebody whose first one was lost or ran out. Their invitation is already used, so they cannot simply sign up again. */
export async function confirmAgainAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? "") };
  const parsed = resetRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  if (!isSupabaseConfigured()) return { ...NOT_CONFIGURED, values: raw };
  const human = humanToken(formData);
  if (human.waiting) return { ...human.waiting, values: raw };

  const supabase = (await createClient())!;
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { captchaToken: human.token, emailRedirectTo: `${await origin()}/auth/confirm?next=${encodeURIComponent("/app/start")}` },
  });
  if (error?.code === "captcha_failed") return { ok: false, message: HUMAN_CHECK_FAILED, values: raw };
  // The same answer for every address, also when asked too often: that error comes only for an account that exists.
  return { ok: true, message: "If an account is waiting for that address to be confirmed, we have sent a new link. Nothing after a few minutes? Look in your spam folder, then try again." };
}

export async function updatePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { password: String(formData.get("password") ?? ""), confirm: String(formData.get("confirm") ?? "") };
  const parsed = newPasswordSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const supabase = await createClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Your reset link has expired. Request a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "insufficient_aal") redirect(updatePasswordVerifyPath());
    if (error.code === "same_password") return { ok: false, message: "That is already your password. Choose a different one." };
    if (error.code === "reauthentication_needed") return { ok: false, message: "For your safety, sign out, sign in again and then change your password." };
    return { ok: false, message: "We could not change your password. Try a different one, or request a new link." };
  }
  // Whoever else was signed in with the old password is signed out.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/app");
}
