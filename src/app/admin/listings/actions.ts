"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/session";

/** Staff finish checking one listing. review_listing() checks staff, two-step sign-in and the reason again, and logs it. */
export async function reviewListingAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/listings");
  const outcome = formData.get("outcome");
  if (outcome !== "published" && outcome !== "changes_requested") redirect("/admin/listings?error=1");
  const { error } = await supabase.rpc("review_listing", {
    p_listing_id: String(formData.get("listingId") ?? ""),
    p_outcome: outcome,
    p_reason: String(formData.get("reason") ?? ""),
  });
  revalidatePath("/admin/listings");
  redirect(`/admin/listings?${error ? "error=1" : `done=${outcome}`}`);
}
