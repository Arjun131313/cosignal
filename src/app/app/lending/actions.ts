"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { penceFrom } from "@/lib/lending";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// The database functions check the loan is this investor's and write the audit log.

const PATH = "/app/lending";
const text = (f: FormData, name: string) => String(f.get(name) ?? "");

export async function addReceiptAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const loan = f.get("loan");
  const date = text(f, "receivedOn");
  const [capital, interest] = [penceFrom(text(f, "capital")), penceFrom(text(f, "interest"))];
  if (!isUuid(loan)) return { ok: false, message: "Choose the loan." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Enter the date you received it." };
  if (Number.isNaN(capital) || Number.isNaN(interest)) return { ok: false, message: "Enter amounts in pounds, such as 1,250.50." };
  const { error } = await supabase.rpc("add_lender_receipt", { p_deal_id: loan, p_received_on: date, p_capital_pence: capital, p_interest_pence: interest });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(PATH, "layout");
  return { ok: true, message: "Added to your private list." };
}

export async function removeReceiptAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const id = f.get("receiptId");
  if (!isUuid(id)) return { ok: false, message: "We could not find that payment." };
  const { error } = await supabase.rpc("remove_lender_receipt", { p_receipt_id: id });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(PATH, "layout");
  return { ok: true };
}

export async function labelLoanAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const loan = f.get("loan");
  if (!isUuid(loan)) return { ok: false, message: "We could not find that loan." };
  const { error } = await supabase.rpc("label_my_loan", { p_deal_id: loan, p_project: text(f, "project") || null, p_region: text(f, "region") || null, p_strategy: text(f, "strategy") || null });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(PATH, "layout");
  return { ok: true, message: "Label saved." };
}

export async function nameOperatorAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const loan = f.get("loan");
  if (!isUuid(loan)) return { ok: false, message: "We could not find that loan." };
  const { error } = await supabase.rpc("name_my_operator", { p_deal_id: loan, p_name: text(f, "operatorName") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(PATH, "layout");
  return { ok: true };
}
