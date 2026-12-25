"use server";

import { codeFromHash } from "@/lib/invite-code";
import { createClient } from "@/lib/supabase/server";

/** Whoever holds the private link from the email. Each one is a button, because email programs open links by themselves. */
export type Application = { reference: string; side: "investor" | "operator"; applied_at: string; state: "unconfirmed" | "waiting" | "invited" };
export type LinkAnswer<T> = { ok: true; value: T } | { ok: false };

async function call<T>(given: string, run: (supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>, p_code: string) => PromiseLike<{ data: T | null; error: unknown }>): Promise<LinkAnswer<T | null>> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };
  const { data, error } = await run(supabase, codeFromHash(String(given)));
  return error ? { ok: false } : { ok: true, value: data };
}

export async function readApplicationAction(code: string): Promise<LinkAnswer<Application | null>> {
  return call<Application>(code, (s, p_code) => s.rpc("my_early_access", { p_code }));
}
export async function confirmApplicationAction(code: string) {
  return call<boolean>(code, (s, p_code) => s.rpc("confirm_early_access", { p_code }));
}
export async function withdrawApplicationAction(code: string) {
  return call<boolean>(code, (s, p_code) => s.rpc("withdraw_early_access", { p_code }));
}
export async function confirmListAction(code: string) {
  return call<boolean>(code, (s, p_code) => s.rpc("confirm_list", { p_code }));
}
export async function leaveListAction(code: string) {
  return call<boolean>(code, (s, p_code) => s.rpc("leave_list", { p_code }));
}
