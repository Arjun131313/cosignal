"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };
const text = (f: FormData, name: string) => String(f.get(name) ?? "");
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function saveContactAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("contactId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/contacts/${id}`);
  const { error } = await supabase.rpc("save_contact", {
    p_contact_id: id,
    p_stage: text(f, "stage"),
    p_follow_up_on: DAY.test(text(f, "followUp")) ? text(f, "followUp") : null,
    p_tags: text(f, "tags").split(","),
  });
  revalidatePath("/app/contacts");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved. Only you can see this." };
}

export async function addContactNoteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("contactId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/contacts/${id}`);
  const { error } = await supabase.rpc("add_contact_note", { p_contact_id: id, p_kind: text(f, "kind"), p_body: text(f, "body"), p_due_on: DAY.test(text(f, "dueOn")) ? text(f, "dueOn") : null });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Added." };
}

export async function changeContactNoteAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("noteId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/contacts");
  const { error } = await supabase.rpc("change_contact_note", { p_note_id: id, p_action: text(f, "action") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}
