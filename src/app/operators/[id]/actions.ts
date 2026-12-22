"use server";

import { redirect } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";

/** report_past_project() checks that the reader can see the project, copies its wording for staff and logs it. */
export async function reportPastProjectAction(formData: FormData): Promise<void> {
  const operatorId = formData.get("operatorId");
  const projectId = formData.get("projectId");
  if (!isUuid(operatorId) || !isUuid(projectId)) redirect("/app");
  const { supabase } = await requireMember(`/operators/${operatorId}`);
  const { error } = await supabase.rpc("report_past_project", { p_project_id: projectId, p_reason: String(formData.get("reason") ?? "") });
  redirect(`/operators/${operatorId}?${error ? "reportError" : "reported"}=${projectId}#project-${projectId}`);
}
