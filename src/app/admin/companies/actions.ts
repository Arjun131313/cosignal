"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

export type LetterState = { message?: string; code?: string };

/** The code is returned once, for printing. The database keeps only its hash. */
export async function writeLetterAction(_prev: LetterState, f: FormData): Promise<LetterState> {
  const { supabase } = await requireMember("/admin/companies");
  const id = f.get("id");
  if (!isUuid(id)) return { message: "We could not find that letter. Reload the page and try again." };
  const { data, error } = await supabase.rpc("write_company_letter", { p_letter_id: id });
  return error || !data ? { message: dbErrorMessage(error) } : { code: data };
}

export async function refuseLetterAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/companies");
  const id = f.get("id");
  if (!isUuid(id)) return { ok: false, message: "We could not find that letter. Reload the page and try again." };
  const { error } = await supabase.rpc("refuse_company_letter", { p_letter_id: id, p_reason: String(f.get("reason") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}
