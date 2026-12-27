import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ListOwner } from "./email-list";

/**
 * Kept in the server's settings, not in the code, because the repository can be
 * read by anybody. Null until both are set, and then nobody can join.
 */
export function listOwner(): ListOwner | null {
  const name = process.env.EMAIL_LIST_OWNER?.trim();
  const contact = process.env.EMAIL_LIST_CONTACT?.trim();
  return name && contact ? { name, contact } : null;
}

/** The owner to name beside the form, or null while the list is closed. Any failure counts as closed. */
export const openList = cache(async (): Promise<ListOwner | null> => {
  // First, so that a page using this is never built ahead of time.
  const supabase = await createClient();
  const owner = listOwner();
  if (!supabase || !owner) return null;
  const { data } = await supabase.rpc("pilot_list_open");
  return data === true ? owner : null;
});
