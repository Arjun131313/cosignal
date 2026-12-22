import "server-only";
import type { createAdminClient } from "./supabase/admin";

/**
 * Removes every authenticator app from one login. Only for use straight after
 * the database has said yes: use_two_step_backup_code() for the member, or
 * allow_two_step_reset() for an administrator. Returns false if any is left.
 */
export async function removeTwoStep(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
  if (error) return false;
  for (const f of data.factors) {
    if ((await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId })).error) return false;
  }
  return true;
}
