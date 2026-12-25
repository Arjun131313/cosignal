import "server-only";
import { createClient } from "@/lib/supabase/server";

/** True once anybody may create an account without an invitation. Any failure counts as closed. */
export async function signUpOpen(): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) return false;
  const { data } = await supabase.rpc("can_sign_up", { p_code: "" });
  return data === true;
}
