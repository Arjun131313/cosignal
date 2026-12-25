"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";
import { requireMember } from "@/lib/session";
import { repaymentProblem } from "@/lib/milestones";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { dealSchema, fieldErrorsFrom, joinDealSchema, messageSchema, milestoneEventSchema, termsSchema, type FormState } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function termsFrom(formData: FormData) {
  return {
    amount: String(formData.get("amount") ?? ""),
    rate: String(formData.get("rate") ?? ""),
    termMonths: String(formData.get("termMonths") ?? ""),
    startOn: String(formData.get("startOn") ?? ""),
  };
}

function dealIdFrom(formData: FormData): string | null {
  const id = String(formData.get("dealId") ?? "");
  return UUID.test(id) ? id : null;
}

function failed(error: PostgrestError, values?: Record<string, string>): FormState {
  return { ok: false, message: dbErrorMessage(error), values };
}

/**
 * Start a loan record. All checks (role, side, terms) are repeated by the
 * create_deal() database function, which also makes the one-time code.
 */
export async function createDealAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/deals/new");
  const raw = { ...termsFrom(formData), title: String(formData.get("title") ?? ""), side: String(formData.get("side") ?? "") };
  const parsed = dealSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const d = parsed.data;
  const { data, error } = await supabase.rpc("create_deal", {
    p_title: d.title,
    p_side: d.side,
    p_amount_pounds: d.amount,
    p_rate_pct: d.rate,
    p_term_months: d.termMonths,
    p_start_on: d.startOn,
  });
  const row = data?.[0];
  if (error || !row) return error ? failed(error, raw) : { ok: false, message: "We could not start the record. Please try again.", values: raw };
  // Ties the record to the two people who were introduced, so nobody else can join it.
  const introduction = formData.get("introductionId");
  const tied = isUuid(introduction) ? await supabase.rpc("link_loan_to_introduction", { p_deal_id: row.deal_id, p_introduction_id: introduction }) : null;
  revalidatePath("/app/deals");
  return { ok: true, message: tied?.error ? "Loan record started, but not tied to your introduction. Send the code only to the person you agreed the loan with." : "Loan record started.", inviteCode: row.invite_code, values: { side: d.side }, redirectTo: `/app/deals/${row.deal_id}` };
}

/** Join a loan record with the code the other party sent, recording your own view of the terms. */
export async function joinDealAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/deals/join");
  const raw = { ...termsFrom(formData), code: String(formData.get("code") ?? "") };
  const parsed = joinDealSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const d = parsed.data;
  const { data, error } = await supabase.rpc("accept_deal_invite", {
    p_code: d.code,
    p_amount_pounds: d.amount,
    p_rate_pct: d.rate,
    p_term_months: d.termMonths,
    p_start_on: d.startOn,
  });
  if (error || !data) return error ? failed(error, raw) : { ok: false, message: "We could not join the record. Please try again.", values: raw };
  revalidatePath("/app/deals");
  return { ok: true, message: "You have joined the loan record.", redirectTo: `/app/deals/${data}` };
}

/** Join the loan this lender was invited to when they opened their account. No code to type. */
export async function joinInvitedAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember("/app/deals");
  if (!dealId) return { ok: false, message: "Loan record not found." };
  const raw = termsFrom(formData);
  const parsed = termsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const d = parsed.data;
  const { error } = await supabase.rpc("accept_my_loan_invite", {
    p_deal_id: dealId,
    p_amount_pounds: d.amount,
    p_rate_pct: d.rate,
    p_term_months: d.termMonths,
    p_start_on: d.startOn,
  });
  if (error) return failed(error, raw);
  revalidatePath("/app", "layout");
  redirect(`/app/deals/${dealId}`); // from here, because this page stops existing once the invitation is used
}

/** "I do not recognise this loan": the record is withdrawn. */
export async function declineLoanInviteAction(formData: FormData) {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember("/app/deals");
  if (!dealId) redirect("/app/deals");
  const { error } = await supabase.rpc("decline_my_loan_invite", { p_deal_id: dealId });
  if (error) redirect(`/app/deals/invited/${dealId}?problem=1`);
  revalidatePath("/app", "layout");
  redirect("/app/deals");
}

/** A new code for a record nobody has joined. The old one stops working. */
export async function renewInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember(dealId ? `/app/deals/${dealId}` : "/app/deals");
  if (!dealId) return { ok: false, message: "Loan record not found." };
  const { data, error } = await supabase.rpc("renew_deal_invite", { p_deal_id: dealId });
  if (error || !data) return error ? failed(error) : { ok: false, message: "We could not make a new code. Please try again." };
  return { ok: true, message: "New code made.", inviteCode: data };
}

export async function withdrawInviteAction(formData: FormData) {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember(dealId ? `/app/deals/${dealId}` : "/app/deals");
  if (dealId) await supabase.rpc("withdraw_deal_invite", { p_deal_id: dealId });
  revalidatePath("/app/deals");
  redirect("/app/deals");
}

/** Record a correction to your own side's terms. The earlier record stays visible. */
export async function recordTermsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember(dealId ? `/app/deals/${dealId}` : "/app/deals");
  if (!dealId) return { ok: false, message: "Loan record not found." };
  const reason = String(formData.get("reason") ?? "").trim();
  const raw = { ...termsFrom(formData), reason };
  const parsed = termsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  if (reason.length < 3 || reason.length > 500) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: { reason: ["Say why, in up to 500 characters. The other side reads it."] }, values: raw };
  const d = parsed.data;
  const { error } = await supabase.rpc("record_deal_terms", {
    p_deal_id: dealId,
    p_amount_pounds: d.amount,
    p_rate_pct: d.rate,
    p_term_months: d.termMonths,
    p_start_on: d.startOn,
    p_reason: reason,
  });
  if (error) return failed(error, raw);
  revalidatePath(`/app/deals/${dealId}`);
  return { ok: true, message: "Your terms are updated. Your earlier record stays in the history." };
}

/** Confirm, dispute, report a delay, describe evidence or propose cancelling, always as your own side. */
export async function recordMilestoneAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const dealId = dealIdFrom(formData);
  const { supabase } = await requireMember(dealId ? `/app/deals/${dealId}` : "/app/deals");
  if (!dealId) return { ok: false, message: "Loan record not found." };
  const raw = { milestoneId: String(formData.get("milestoneId") ?? ""), kind: String(formData.get("kind") ?? ""), note: String(formData.get("note") ?? "") };
  const parsed = milestoneEventSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors = fieldErrorsFrom(parsed.error);
    return { ok: false, message: fieldErrors.note?.[0] ?? (fieldErrors.kind ? "Choose what you want to record." : "Please try again."), fieldErrors, values: raw };
  }
  if (parsed.data.kind === "confirm") {
    // The page hides this choice too, but a page left open can be out of date.
    const [states, mine] = await Promise.all([
      supabase.rpc("deal_milestone_states", { p_deal_id: dealId }),
      supabase.from("milestone_events").select("id, party, kind").eq("milestone_id", parsed.data.milestoneId),
    ]);
    const { data: deal } = await supabase.from("my_deals").select("my_side").eq("id", dealId).maybeSingle();
    const step = states.data?.find((m) => m.id === parsed.data.milestoneId);
    if (states.error || mine.error || !deal || !step) return { ok: false, message: "We could not check this loan's earlier steps. Please try again.", values: raw };
    const problem = repaymentProblem(states.data, step.pos, mine.data, deal.my_side);
    if (problem) return { ok: false, message: problem, values: raw };
  }
  const { error } = await supabase.rpc("record_milestone_event", { p_milestone_id: parsed.data.milestoneId, p_kind: parsed.data.kind, p_note: parsed.data.note });
  if (error) return failed(error, raw);
  revalidatePath(`/app/deals/${dealId}`);
  revalidatePath("/app/deals");
  return { ok: true, message: "Recorded. The other side can see it now." };
}

/** Send a private message. Row level security checks you are a party and that the sender is you. */
export async function sendMessageAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const dealId = dealIdFrom(formData);
  const { supabase, ctx } = await requireMember(dealId ? `/app/deals/${dealId}/messages` : "/app/deals");
  if (!dealId) return { ok: false, message: "Loan record not found." };
  const raw = { body: String(formData.get("body") ?? "") };
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the message.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const { error } = await supabase.from("deal_messages").insert({ deal_id: dealId, sender_id: ctx.userId, body: parsed.data.body });
  if (error) return { ok: false, message: error.code === "54000" ? dbErrorMessage(error) : "We could not send your message. Please try again.", values: raw };
  revalidatePath(`/app/deals/${dealId}/messages`);
  // Clear the box after sending.
  return { ok: true, message: "Sent.", values: { body: "" } };
}
