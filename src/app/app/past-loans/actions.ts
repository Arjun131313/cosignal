"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { readPastLoans } from "@/lib/past-loans";
import { requireMember } from "@/lib/session";
import { joinDealSchema, type FormState } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idFrom = (formData: FormData, name: string) => {
  const id = String(formData.get(name) ?? "");
  return UUID.test(id) ? id : null;
};

export async function addPastLoansAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/past-loans/new");
  const read = readPastLoans(formData);
  if (!read.ok) return read.state;
  const { data, error } = await supabase.rpc("add_past_loans", { p_label: read.label, p_loans: read.loans });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: dbErrorMessage(error), values: Object.fromEntries([...formData].filter((e): e is [string, string] => typeof e[1] === "string")) };
  revalidatePath("/app/past-loans");
  return { ok: true, message: "Past loans added.", inviteCode: row.invite_code };
}

/** A new link, for one that ran out or went to the wrong person. */
export async function renewCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/past-loans");
  const id = idFrom(formData, "groupId");
  const { data, error } = id ? await supabase.rpc("renew_past_loans_code", { p_group_id: id }) : { data: null, error: null };
  if (!data) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/past-loans");
  return { ok: true, message: "New invitation made. The old one no longer works.", inviteCode: data };
}

export async function removePastLoansAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/past-loans");
  const id = idFrom(formData, "groupId");
  const { error } = id ? await supabase.rpc("remove_past_loans", { p_group_id: id }) : { error: { code: "P0002", message: "not found" } };
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/past-loans");
  return { ok: true, message: "Removed." };
}

export async function openPastLoansAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/past-loans/open");
  const raw = String(formData.get("code") ?? "");
  const code = joinDealSchema.shape.code.safeParse(raw);
  if (!code.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: { code: [code.error.issues[0].message] }, values: { code: raw } };
  const { error } = await supabase.rpc("open_past_loans", { p_code: code.data });
  if (error) return { ok: false, message: dbErrorMessage(error), values: { code: raw } };
  revalidatePath("/app", "layout");
  redirect("/app/past-loans");
}

export async function answerPastLoanAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/past-loans");
  const id = idFrom(formData, "loanId");
  const outcome = String(formData.get("outcome") ?? "");
  const repaidOn = String(formData.get("repaidOn") ?? "");
  const values = { outcome, repaidOn };
  if (!id || (outcome !== "repaid" && outcome !== "not_repaid" && outcome !== "not_recognised")) return { ok: false, message: "Choose an answer.", values };
  if (outcome === "repaid" && !/^\d{4}-\d{2}-\d{2}$/.test(repaidOn)) return { ok: false, message: "Enter the date it was repaid.", values };
  const { error } = await supabase.rpc("answer_past_loan", { p_loan_id: id, p_outcome: outcome, p_repaid_on: outcome === "repaid" ? repaidOn : null });
  if (error) return { ok: false, message: dbErrorMessage(error), values };
  revalidatePath("/app/past-loans");
  return { ok: true, message: "Recorded." };
}
