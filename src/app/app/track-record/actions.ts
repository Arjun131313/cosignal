"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/session";
import { dbErrorMessage } from "@/lib/db-errors";
import { fieldErrorsFrom, shareLabelSchema, type FormState } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Make a link to the operator's track record. The database checks the role and makes the token. */
export async function createShareAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/track-record");
  const raw = { label: String(formData.get("label") ?? "") };
  const parsed = shareLabelSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const forVisitors = formData.get("forVisitors") === "on";
  const { data, error } = await supabase.rpc("create_track_record_share", { p_label: parsed.data.label, p_for_visitors: forVisitors });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: error ? dbErrorMessage(error) : "We could not make the link. Please try again.", values: raw };
  revalidatePath("/app/track-record");
  return { ok: true, message: "Link made. Copy it now: we only show it once.", shareToken: row.token, values: { opens: forVisitors ? "visitors" : "members" } };
}

/** Turn a link off for good. */
export async function revokeShareAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/track-record");
  const id = String(formData.get("shareId") ?? "");
  if (!UUID.test(id)) return { ok: false, message: "That link could not be found." };
  const { error } = await supabase.rpc("revoke_track_record_share", { p_share_id: id });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/track-record");
  return { ok: true, message: "Link turned off." };
}
