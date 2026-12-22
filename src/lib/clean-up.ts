import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Finishes what the database cannot do itself: deletes stored files and
 * sign-in logins that belonged to closed accounts. Takes the server-key
 * client as an argument, and has no "server-only" import, because the nightly
 * job (netlify/functions/nightly-clean-up.mts) runs outside Next.js. Never
 * import it from a Client Component.
 *
 * Safe to run at any time and as often as you like: anything that fails stays
 * in the queue for next time.
 */
type Admin = SupabaseClient<Database>;
export type CleanUpResult = { files: number; logins: number; problems: string[] };

export async function cleanUp(admin: Admin): Promise<CleanUpResult> {
  const result: CleanUpResult = { files: 0, logins: 0, problems: [] };
  const { data: queue, error } = await admin.rpc("clean_up_queue");
  if (error || !queue) return { ...result, problems: [`queue: ${error?.message ?? "no answer"}`] };

  for (const [store, paths] of [["listing-files", queue.files], ["project-photos", queue.photos ?? []]] as const) {
    if (!paths.length) continue;
    const { error: storeError } = await admin.storage.from(store).remove(paths);
    const { error: doneError } = storeError ? { error: storeError } : await admin.rpc("files_deleted", { p_paths: paths });
    if (doneError) result.problems.push(`files: ${doneError.message}`);
    else result.files += paths.length;
  }

  for (const { user_id, keep_profile } of queue.logins) {
    // With loan records left, the login is emptied (no email, password or
    // sessions) but its id stays, because the records point at it.
    const { error: loginError } = await admin.auth.admin.deleteUser(user_id, keep_profile);
    if (loginError && loginError.status !== 404) {
      result.problems.push(`login: ${loginError.message}`);
      continue;
    }
    const { error: doneError } = await admin.rpc("login_removed", { p_user: user_id });
    if (doneError) result.problems.push(`login: ${doneError.message}`);
    else result.logins += 1;
  }
  return result;
}
