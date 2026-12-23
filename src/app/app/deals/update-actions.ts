"use server";

import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { readScores } from "@/lib/reviews";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// The database functions check who may do each of these, tell the other side
// and write the audit log.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };
const text = (f: FormData, name: string) => String(f.get(name) ?? "");
/** A whole number, or NaN for anything else, including an empty box. */
const whole = (v: string) => (/^\s*\d{1,3}\s*%?\s*$/.test(v) ? parseInt(v, 10) : Number.NaN);

export async function postUpdateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("dealId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const percent = whole(text(f, "percent"));
  const delay = whole(text(f, "delay"));
  if (Number.isNaN(percent)) return { ok: false, message: "Enter how much is complete, from 0 to 100." };
  if (Number.isNaN(delay)) return { ok: false, message: "Enter the delay in whole months, or 0." };
  const { error } = await supabase.rpc("post_deal_update", { p_deal_id: id, p_percent: percent, p_delay_months: delay, p_body: text(f, "body") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Posted. The investor has been told." };
}

export async function correctUpdateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const [id, updateId] = [f.get("dealId"), f.get("updateId")];
  if (!isUuid(id) || !isUuid(updateId)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const { error } = await supabase.rpc("correct_deal_update", { p_update_id: updateId, p_body: text(f, "body") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Correction added." };
}

export async function writeReviewAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("dealId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const rating = whole(text(f, "rating"));
  if (Number.isNaN(rating)) return { ok: false, message: "Choose a rating from 1 to 5." };
  const side = text(f, "side");
  const scores = side === "investor" || side === "operator" ? readScores(side, (n) => text(f, n)) : null; // the database checks the side
  if (!scores) return { ok: false, message: "Give each point a score from 1 to 5." };
  const { error } = await supabase.rpc("write_deal_review", { p_deal_id: id, p_rating: rating, p_body: text(f, "body"), p_scores: scores });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function replyToReviewAction(_prev: FormState, f: FormData): Promise<FormState> {
  const [id, reviewId] = [f.get("dealId"), f.get("reviewId")];
  if (!isUuid(id) || !isUuid(reviewId)) return GONE;
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const { error } = await supabase.rpc("reply_to_review", { p_review_id: reviewId, p_body: text(f, "body") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function reportUpdateOrReviewAction(f: FormData): Promise<void> {
  const [id, target, kind] = [f.get("dealId"), f.get("id"), f.get("kind")];
  if (!isUuid(id)) redirect("/app/deals");
  const { supabase } = await requireMember(`/app/deals/${id}`);
  const ok = isUuid(target) && (kind === "update" || kind === "review") && !(await supabase.rpc("report_update_or_review", { p_kind: kind, p_id: target, p_reason: text(f, "reason") })).error;
  redirect(`/app/deals/${id}?reported=${ok ? 1 : 0}`);
}

/** Copies one message from the other side for staff. The database refuses your own messages and anyone else's loans. */
export async function reportLoanMessageAction(f: FormData): Promise<void> {
  const [id, messageId] = [f.get("dealId"), text(f, "messageId")];
  if (!isUuid(id)) redirect("/app/deals");
  const { supabase } = await requireMember(`/app/deals/${id}/messages`);
  const ok = /^\d{1,15}$/.test(messageId) && !(await supabase.rpc("report_loan_message", { p_message_id: Number(messageId), p_reason: text(f, "reason") })).error;
  redirect(`/app/deals/${id}/messages?reported=${ok ? 1 : 0}`);
}
