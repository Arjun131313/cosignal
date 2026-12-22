"use server";

import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { isRoute, isStep } from "@/lib/repayment-plan";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// The database functions check which side may do each of these, tell the other
// side and write the audit log.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };
const text = (f: FormData, name: string) => String(f.get(name) ?? "");

export async function setRouteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const [id, route] = [f.get("dealId"), f.get("route")];
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  if (!isRoute(route)) return { ok: false, message: "Choose how the loan will be repaid." };
  const { error } = await supabase.rpc("set_repayment_route", { p_deal_id: id, p_route: route });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved. The lender has been told." };
}

export async function tickStepAction(_prev: FormState, f: FormData): Promise<FormState> {
  const [id, step] = [f.get("dealId"), f.get("step")];
  if (!isUuid(id) || !isStep(step)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const { error } = await supabase.rpc("tick_repayment_step", { p_deal_id: id, p_step: step, p_done: text(f, "done") === "1" });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function askExtensionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("dealId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const date = text(f, "newDue");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Choose the new date." };
  const { error } = await supabase.rpc("ask_for_extension", { p_deal_id: id, p_new_due_on: date, p_reason: text(f, "extensionReason") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent. The lender has been told and can accept or refuse." };
}

export async function answerExtensionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const [id, request, answer] = [f.get("dealId"), f.get("extensionId"), text(f, "answer")];
  if (!isUuid(id) || !isUuid(request)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  if (answer === "withdraw") {
    const { error } = await supabase.rpc("withdraw_extension", { p_extension_id: request });
    return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
  }
  if (answer !== "accept" && answer !== "refuse") return { ok: false, message: "Choose accept or refuse." };
  const { error } = await supabase.rpc("answer_extension", { p_extension_id: request, p_accept: answer === "accept" });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function reportExtensionAction(f: FormData): Promise<void> {
  const [id, request] = [f.get("dealId"), f.get("id")];
  if (!isUuid(id)) redirect("/app/deals");
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const ok = isUuid(request) && !(await supabase.rpc("report_extension", { p_extension_id: request, p_reason: text(f, "reason") })).error;
  redirect(`/app/deals/${id}?reported=${ok ? 1 : 0}`);
}
