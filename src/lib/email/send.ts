import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { type ListOwner, renderEmail } from "./templates";

/**
 * Sends what is waiting in email_outbox through Resend. Takes everything it
 * needs as arguments and has no "server-only" import, because it runs outside
 * Next.js (netlify/functions/send-emails.mts). Never import it from a Client
 * Component. The database hands out nothing while email_sending is off.
 */
export type SendSettings = { key: string; from: string; replyTo?: string; site: string; list?: ListOwner };
export type SendResult = { sent: number; failed: number; problems: string[] };

/** One plain address. The email service would also accept "Name <address>", which nobody should be able to choose. */
const PLAIN = /^[^\s<>,;"]+@[^\s<>,;"@]+$/;

/** Retrying cannot help with these: the address or the email itself was refused. */
const HOPELESS = new Set([400, 422]);

/** Our key, our domain or our daily limit: true of every email, so stop here and keep them all for later. */
const OUR_SIDE = new Set([401, 403, 429]);

export async function sendWaitingEmails(admin: SupabaseClient<Database>, s: SendSettings, post: typeof fetch = fetch, limit = 40): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, problems: [] };
  const { data: jobs, error } = await admin.rpc("take_emails", { p_limit: limit });
  if (error) return { ...result, problems: [`queue: ${error.message}`] };
  const hold = async (id: string, problem: string) => {
    const { error: holdError } = await admin.rpc("hold_email", { p_id: id, p_problem: problem });
    if (holdError) result.problems.push(`hold: ${holdError.message}`);
    result.failed += 1;
  };
  let holding: string | null = null;
  for (const job of jobs ?? []) {
    if (holding) {
      await hold(job.id, holding);
      continue;
    }
    const email = renderEmail(job, s.site, s.list);
    let problem: string | null = null;
    let hopeless = false;
    if (!email || !job.to_email || !PLAIN.test(job.to_email)) {
      problem = email ? "no address" : `unknown kind: ${job.kind}`;
      hopeless = true;
    } else {
      try {
        const res = await post("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            authorization: `Bearer ${s.key}`,
            "content-type": "application/json",
            "user-agent": "transactional-mailer/1.0",
            // The same email is never sent twice, even if we crash before writing down that it went.
            "idempotency-key": job.id,
          },
          body: JSON.stringify({ from: s.from, to: [job.to_email], subject: email.subject, html: email.html, text: email.text, ...(s.replyTo ? { reply_to: s.replyTo } : {}) }),
          signal: AbortSignal.timeout(10_000),
        });
        // The status only: the answer can repeat the address.
        if (!res.ok) problem = `email service answered ${res.status}`;
        hopeless = HOPELESS.has(res.status);
        if (OUR_SIDE.has(res.status)) holding = problem;
      } catch {
        problem = "email service could not be reached";
      }
    }
    if (holding) {
      result.problems.push(holding);
      await hold(job.id, holding);
      continue;
    }
    const { error: doneError } = await admin.rpc("finish_email", { p_id: job.id, p_sent: !problem, p_problem: problem, p_give_up: hopeless });
    if (doneError) result.problems.push(`finish: ${doneError.message}`);
    if (problem) {
      result.failed += 1;
      if (!result.problems.includes(problem)) result.problems.push(problem);
    } else result.sent += 1;
  }
  return result;
}
