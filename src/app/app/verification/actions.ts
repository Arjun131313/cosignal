"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";
import { VERIFICATION_PATH } from "@/lib/verification";

const text = (f: FormData, k: string) => String(f.get(k) ?? "");

/** The database decides every one of these: whether it is open, what is missing, and what can be done next. */
export async function saveDetailsAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(VERIFICATION_PATH);
  const { error } = await supabase.rpc("save_member_details", {
    p_legal_name: text(f, "legalName"),
    p_phone: text(f, "phone"),
    p_residence: text(f, "residence"),
    p_address: text(f, "address"),
    p_lends_as: text(f, "lendsAs") || "individual",
    p_company_number: text(f, "companyNumber") || null,
  });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(VERIFICATION_PATH);
  return { ok: true, message: "Saved." };
}

export async function submitApplicationAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(VERIFICATION_PATH);
  if (f.get("agree") !== "on") return { ok: false, message: "Tick the box to say your details are true and up to date." };
  const { error } = await supabase.rpc("submit_application", { p_role: text(f, "role") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(VERIFICATION_PATH);
  return { ok: true, message: "Sent." };
}

export async function answerApplicationAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(VERIFICATION_PATH);
  const action = text(f, "action");
  if (action !== "reply" && action !== "appeal" && action !== "withdraw") return { ok: false, message: "Choose what to do." };
  const { error } = await supabase.rpc("answer_application", { p_role: text(f, "role"), p_action: action, p_body: text(f, "body") || null });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(VERIFICATION_PATH);
  return { ok: true, message: action === "withdraw" ? "Withdrawn." : "Sent." };
}
