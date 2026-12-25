import { createClient } from "@supabase/supabase-js";
import { cleanUp } from "../../src/lib/clean-up";
import type { Database } from "../../src/lib/database.types";

/**
 * Runs once a night on the published site (Netlify ignores the schedule on
 * previews). First deletes old data of the kinds switched on in
 * retention_periods (all off until the periods are confirmed), then finishes
 * closed accounts. Logs counts only, never names, ids or file paths.
 *
 * Outside Next.js, only this file, send-emails.mts and company-watch.mts read
 * the server key to reach the database.
 */
export default async function nightlyCleanUp() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    console.log("nightly clean-up: not set up, nothing done");
    return;
  }
  const admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data: deleted, error } = await admin.rpc("run_retention");
  const { files, logins, problems } = await cleanUp(admin);
  // Once a month, an alert on the site for each operator with monthly updates to send. No email.
  const { data: reminded, error: reminderError } = await admin.rpc("remind_monthly_updates");
  if (reminderError) problems.push(`monthly reminders: ${reminderError.message}`);
  // An alert on the site 30 days before one of a member's checks runs out. No email.
  const { data: expiring, error: expiringError } = await admin.rpc("remind_expiring_checks");
  if (expiringError) problems.push(`check reminders: ${expiringError.message}`);
  // An alert on the site 90, 60, 30, 14 and 7 days before a loan is due, and once the date has passed.
  const { data: due, error: dueError } = await admin.rpc("remind_repayments");
  if (dueError) problems.push(`repayment reminders: ${dueError.message}`);
  // Email summaries for members who asked for them. Nothing is queued while emails are off.
  const { error: summaryError } = await admin.rpc("queue_summaries");
  if (summaryError) problems.push(`email summaries: ${summaryError.message}`);
  // Addresses nobody confirmed within a week, and emails that waited too long.
  const { error: unconfirmedError } = await admin.rpc("drop_unconfirmed");
  if (unconfirmedError) problems.push(`unconfirmed addresses: ${unconfirmedError.message}`);
  console.log("nightly clean-up:", JSON.stringify({ deleted, files, logins, reminded, expiring, due }));
  // Staff see when it last worked on /admin/problems.
  await admin.rpc("record_job_run", { p_job: "nightly clean-up", p_worked: !error && !problems.length });
  // Shown as a failed run in Netlify. Everything left over is tried again tomorrow.
  if (error || problems.length) throw new Error(`nightly clean-up had problems: ${[error?.message, ...problems].filter(Boolean).join("; ")}`);
}

export const config = { schedule: "20 3 * * *" };
