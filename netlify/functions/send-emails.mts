import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/database.types";
import { sendWaitingEmails } from "../../src/lib/email/send";

/**
 * Sends waiting emails. Does nothing until RESEND_API_KEY, EMAIL_FROM and the
 * site address are set here AND the email_sending switch is on (it is off).
 * Runs on the published site only. Logs counts, never addresses.
 */
export default async function sendEmails() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (!url || !serviceKey || !key || !from || !site) {
    console.log("send emails: not set up, nothing done");
    return;
  }
  const [name, contact] = [process.env.EMAIL_LIST_OWNER?.trim(), process.env.EMAIL_LIST_CONTACT?.trim()];
  const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { sent, failed, problems } = await sendWaitingEmails(admin, { key, from, replyTo: process.env.EMAIL_REPLY_TO?.trim(), site, list: name && contact ? { name, contact } : undefined });
  if (sent || failed) console.log("send emails:", JSON.stringify({ sent, failed }));
  if (problems.length) {
    await admin.rpc("record_job_run", { p_job: "send emails", p_worked: false });
    throw new Error(`send emails had problems: ${problems.join("; ")}`);
  }
  if (sent) await admin.rpc("record_job_run", { p_job: "send emails", p_worked: true });
}

export const config = { schedule: "*/5 * * * *" };
