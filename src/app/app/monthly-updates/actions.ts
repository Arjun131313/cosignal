"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

const whole = (v: string) => (/^\s*\d{1,3}\s*%?\s*$/.test(v) ? parseInt(v, 10) : Number.NaN);

/** send_monthly_updates() decides which loans may be sent, copies the record itself, and sends all or none. */
export async function sendMonthlyUpdatesAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/monthly-updates");
  const text = (name: string) => String(f.get(name) ?? "").trim();
  const ids = f.getAll("loan").filter(isUuid);
  if (!ids.length) return { ok: false, message: "Nothing was sent. Tick at least one loan." };
  const same = text("same");
  const items = [];
  for (const id of ids) {
    const title = text(`title-${id}`) || "a loan";
    const [percent, delay, body] = [whole(text(`percent-${id}`)), whole(text(`delay-${id}`)), text(`body-${id}`) || same];
    const last = Number(text(`last-${id}`) || 0);
    const stop = (why: string): FormState => ({ ok: false, message: `Nothing was sent. ${title}: ${why}` });
    if (Number.isNaN(percent) || percent > 100) return stop("enter how much work is complete, from 0 to 100.");
    if (percent < last) return stop(`your last update said ${last}%, so progress cannot go below that.`);
    if (Number.isNaN(delay) || delay > 36) return stop("say how many months late it is running, from 0 to 36.");
    if (body.length < 20 || body.length > 1000) return stop("write what happened in 20 to 1,000 characters.");
    items.push({ deal_id: id, percent, delay, body });
  }
  const { data, error } = await supabase.rpc("send_monthly_updates", { p_month: text("month"), p_items: items });
  if (error) return { ok: false, message: `Nothing was sent. ${dbErrorMessage(error)}` };
  revalidatePath("/app/monthly-updates");
  return { ok: true, message: `Sent ${data === 1 ? "1 update" : `${data} updates`}. Each investor sees theirs on the loan and gets an alert here when they next sign in. We do not send emails yet.` };
}
