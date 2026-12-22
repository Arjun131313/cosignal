"use server";

import { redirect } from "next/navigation";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { DATA_PATH } from "@/lib/access";
import { cleanUp } from "@/lib/clean-up";
import { dbErrorMessage } from "@/lib/db-errors";
import { getPublicSupabaseConfig } from "@/lib/env";
import { humanToken } from "@/lib/human-check";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { closeAccountSchema, fieldErrorsFrom, type FormState } from "@/lib/validation";

/**
 * Closes the signed-in member's account. In order: the password again, the
 * database's yes as the member (closing_summary refuses staff and weak
 * sessions), then the server key closes it. Files and the login are deleted
 * straight afterwards; if that fails the nightly job tries again, and the
 * account can do nothing in the meantime.
 */
export async function closeAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember(DATA_PATH);
  const parsed = closeAccountSchema.safeParse({ password: String(formData.get("password") ?? ""), understood: formData.get("understood") ?? undefined });
  if (!parsed.success) return { ok: false, message: "Your account is still open. Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error) };

  const admin = createAdminClient();
  const config = getPublicSupabaseConfig();
  if (!admin || !config || !ctx.email) return { ok: false, message: "Accounts cannot be closed on this site yet. Your account is still open." };

  const human = humanToken(formData);
  if (human.waiting) return { ok: false, message: `Your account is still open. ${human.waiting.message}` };
  // A separate client, so checking the password does not touch this session.
  const check = createPlainClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data: signedIn, error: passwordError } = await check.auth.signInWithPassword({ email: ctx.email, password: parsed.data.password, options: { captchaToken: human.token } });
  if (passwordError || signedIn.user?.id !== ctx.userId) {
    const wrong = passwordError?.code === "invalid_credentials";
    return {
      ok: false,
      message: wrong ? "Your account is still open. Please fix the highlighted fields." : "We could not check your password just now, so your account is still open. Please try again in a few minutes.",
      fieldErrors: wrong ? { password: ["That is not your password."] } : undefined,
    };
  }

  const { error: refused } = await supabase.rpc("closing_summary");
  const { error } = refused ? { error: refused } : await admin.rpc("close_account", { p_user: ctx.userId });
  if (error) {
    await check.auth.signOut({ scope: "local" });
    return { ok: false, message: `Your account is still open. ${dbErrorMessage(error)}` };
  }

  const { problems } = await cleanUp(admin);
  if (problems.length) console.error("closing an account: left for the nightly clean-up:", problems.join("; "));
  await supabase.auth.signOut({ scope: "local" });
  redirect("/account-closed");
}
