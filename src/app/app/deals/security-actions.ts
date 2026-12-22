"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { isSecurityKind } from "@/lib/security";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** The database checks which side this is, keeps the earlier version and tells the other side. */
export async function recordSecurityAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("dealId");
  if (!isUuid(id)) return { ok: false, message: "We could not find that. Go back and try again." };
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const kinds = f.getAll("kinds").filter(isSecurityKind);
  const date = String(f.get("chargeOn") ?? "");
  if (!kinds.length) return { ok: false, message: "Choose what secures the loan, or “Nothing secures it”." };
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Enter the date the charge was signed." };
  const { error } = await supabase.rpc("record_loan_security", { p_deal_id: id, p_kinds: kinds, p_charge_on: date || null });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved." };
}
