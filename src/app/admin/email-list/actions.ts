"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** When somebody asks to come off the list. Logged without the address. */
export async function removeFromListAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/email-list");
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { ok: false, fieldErrors: { email: ["Enter the address to remove."] } };
  const { data, error } = await supabase.rpc("remove_from_pilot_list", { p_email: email });
  if (error) return { ok: false, message: dbErrorMessage(error), values: { email } };
  if (!data) return { ok: false, message: "That address is not on the list. Check the spelling.", values: { email } };
  revalidatePath("/admin/email-list");
  return { ok: true, message: "Removed. If you have already copied the list to an email service, remove the address there too." };
}
