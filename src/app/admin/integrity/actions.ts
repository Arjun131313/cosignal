"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseReview } from "@/lib/integrity";
import { requireMember } from "@/lib/session";

/** The same decision for a group of past loans whose two sides look connected. */
export async function decidePastLoansAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/integrity");
  const groupId = String(formData.get("groupId") ?? "");
  const parsed = parseReview({ flagId: 1, outcome: formData.get("outcome"), reason: formData.get("reason") });
  if (!parsed.ok || !/^[0-9a-f-]{36}$/i.test(groupId)) redirect("/admin/integrity?error=input");
  const { outcome, reason } = parsed.value;
  const { error } = await supabase.rpc("decide_past_loan_link", { p_group_id: groupId, p_outcome: outcome, p_reason: reason });
  if (error) redirect("/admin/integrity?error=failed");
  revalidatePath("/admin/integrity");
  redirect(`/admin/integrity?done=${outcome}`);
}

/**
 * Staff decision on one integrity flag. requireMember sends anyone who is not
 * staff with two-step sign-in away; review_integrity_flag() checks again,
 * adds the review (never edits the flag) and writes the audit log.
 */
export async function reviewFlagAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/integrity");
  const parsed = parseReview({ flagId: formData.get("flagId"), outcome: formData.get("outcome"), reason: formData.get("reason") });
  if (!parsed.ok) redirect("/admin/integrity?error=input");
  const { flagId, outcome, reason } = parsed.value;
  const { error } = await supabase.rpc("review_integrity_flag", { p_flag_id: flagId, p_outcome: outcome, p_reason: reason });
  if (error) redirect("/admin/integrity?error=failed");
  revalidatePath("/admin/integrity");
  redirect(`/admin/integrity?done=${outcome}`);
}
