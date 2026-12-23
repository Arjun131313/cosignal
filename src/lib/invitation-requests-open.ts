import "server-only";
import { createClient } from "@/lib/supabase/server";

/** True only for a visitor with no account, and only while the switch is on. Any failure counts as closed. */
export async function invitationRequestsOpen(): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) return false;
  const { data } = await supabase.rpc("invitation_requests_open");
  return data === true;
}
