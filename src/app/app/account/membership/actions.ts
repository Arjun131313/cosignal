"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import type { PlanKey } from "@/lib/database.types";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

const PATH = "/app/account/membership";
const DONE = {
  cancel: "Cancelled. The page shows the last day of your membership.",
  keep: "Your membership carries on.",
  switch: "Saved. Your plan changes with your next payment.",
  stay: "You are staying on your plan.",
} as const;

/** change_membership() decides what is allowed and logs it. Starting one needs a payment company, which is not connected. */
export async function changeMembershipAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const action = String(f.get("change"));
  if (!Object.hasOwn(DONE, action)) return { ok: false, message: "Choose what to change." };
  const { error } = await supabase.rpc("change_membership", { p_action: action as keyof typeof DONE, ...(action === "switch" ? { p_plan: String(f.get("plan")) as PlanKey } : {}) });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(PATH);
  return { ok: true, message: DONE[action as keyof typeof DONE] };
}
