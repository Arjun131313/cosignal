"use server";

import { redirect } from "next/navigation";
import { requireMember } from "@/lib/session";

/** Report a listing to staff. report_listing() checks the member can see it. */
export async function reportListingAction(formData: FormData): Promise<void> {
  const id = String(formData.get("listingId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/app/discover");
  const { supabase } = await requireMember(`/app/discover/${id}`);
  const { error } = await supabase.rpc("report_listing", { p_listing_id: id, p_reason: String(formData.get("reason") ?? "") });
  redirect(`/app/discover/${id}?reported=${error ? 0 : 1}`);
}
