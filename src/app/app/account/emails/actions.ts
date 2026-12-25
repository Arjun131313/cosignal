"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

export async function saveEmailChoicesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/account/emails");
  const on = (k: string) => formData.get(k) === "on";
  const { error } = await supabase.rpc("save_email_choices", { p_how_often: String(formData.get("howOften") ?? ""), p_introductions: on("introductions"), p_messages: on("messages"), p_loans: on("loans"), p_discovery: on("discovery") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/account/emails");
  return { ok: true, message: "Saved." };
}
