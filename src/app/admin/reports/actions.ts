"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/session";

/** Staff answer a report. decide_report() checks staff, two-step sign-in and the reason, acts, and logs it. */
export async function decideReportAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/reports");
  const outcome = formData.get("outcome");
  if (outcome !== "removed" && outcome !== "no_action") redirect("/admin/reports?error=1");
  const { error } = await supabase.rpc("decide_report", { p_report_id: String(formData.get("reportId") ?? ""), p_outcome: outcome, p_note: String(formData.get("note") ?? "") });
  revalidatePath("/admin/reports");
  redirect(`/admin/reports?${error ? "error=1" : "done=1"}`);
}
