"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";

/** Who will answer. assign_contact_message() checks staff and two-step sign-in. */
export async function assignContactAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/messages");
  const [id, to] = [formData.get("messageId"), formData.get("assignedTo")];
  if (!isUuid(id)) redirect("/admin/messages?error=1");
  const { error } = await supabase.rpc("assign_contact_message", { p_message_id: id, p_assigned_to: isUuid(to) ? to : null });
  revalidatePath("/admin/messages");
  redirect(`/admin/messages?${error ? "error=1" : "assigned=1"}`);
}

/** Records that staff replied by email. answer_contact_message() checks staff and two-step sign-in, and logs it. */
export async function answerContactAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/messages");
  const id = formData.get("messageId");
  if (!isUuid(id)) redirect("/admin/messages?error=1");
  const { error } = await supabase.rpc("answer_contact_message", { p_message_id: id, p_note: String(formData.get("note") ?? "") });
  revalidatePath("/admin/messages");
  redirect(`/admin/messages?${error ? "error=1" : "done=1"}`);
}
