"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { parseQuestionnaire } from "@/lib/questionnaire";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

export type QuestionsState = FormState & { wrong?: string[] };

/** Saves only once every risk question is answered rightly. The risk answers themselves are not kept, only the date. */
export async function saveQuestionsAction(_prev: QuestionsState, formData: FormData): Promise<QuestionsState> {
  const { supabase, ctx } = await requireMember("/app/questions");
  if (!ctx.roles.includes("investor")) return { ok: false, message: "These questions are for investors." };
  const values = Object.fromEntries([...formData.entries()].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
  const { answers, errors, wrong } = parseQuestionnaire((k) => values[k] ?? "");
  if (!answers) {
    const message = Object.keys(errors).length ? "Nothing is saved yet. Please answer the highlighted questions." : "Nothing is saved yet. Read the notes on the highlighted risks, then change your answer.";
    return { ok: false, message, fieldErrors: errors, wrong, values };
  }
  const { error } = await supabase.rpc("save_investor_profile", { p_experience: answers.experience, p_category: answers.category, p_capital_band: answers.capitalBand, p_risks_read: true });
  if (error) return { ok: false, message: dbErrorMessage(error), values };
  const { error: countryError } = await supabase.from("profiles").update({ country: answers.country }).eq("id", ctx.userId);
  if (countryError) return { ok: false, message: "Your answers are saved, but your country was not. Please save again.", values };
  revalidatePath("/app/questions");
  return { ok: true, message: "Saved. You can change your answers at any time.", values };
}
