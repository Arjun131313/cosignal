import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { monthlyUpdateText, progressLine } from "@/lib/monthly-update";
import { requireMember } from "@/lib/session";
import { monthLabel } from "@/lib/track-record";
import { ActionForm } from "@/components/action-form";
import { MonthlyFactsList } from "@/components/monthly-facts";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { sendMonthlyUpdatesAction } from "./actions";
import { CopyButton } from "./copy-button";

export const metadata: Metadata = { title: "Monthly updates" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/monthly-updates");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">Only operators send monthly updates.</Notice>;
  const { data, error } = await supabase.rpc("my_monthly_drafts");
  if (error) return <Notice kind="warn">Your drafts could not be loaded. Please try again.</Notice>;
  const waiting = data.filter((d) => !d.sent_at);
  const sent = data.filter((d) => d.sent_at);
  if (!data.length) {
    return (
      <Card>
        <p className="font-semibold text-ink-900">No drafts yet</p>
        <p className="mt-1 text-sm text-ink-700">On the 1st of each month you get a draft for every loan that was open the month before and that the investor had joined.</p>
      </Card>
    );
  }
  const month = data[0].month;
  return (
    <div className="grid gap-6">
      {waiting.length ? (
        <ActionForm action={sendMonthlyUpdatesAction} label={`Updates for ${monthLabel(month)}`} className="gap-5" keepValues>
          <input type="hidden" name="month" value={month} />
          <h2 className="text-lg font-semibold text-ink-900">
            {monthLabel(month)}: {waiting.length === 1 ? "1 draft" : `${waiting.length} drafts`} to check
          </h2>
          {waiting.length > 1 && (
            <Card>
              <Field
                label="The same words for every loan you tick (optional)"
                name="same"
                as="textarea"
                rows={3}
                hint="Used only where a loan's own box is empty. Do not mention other investors or their loans: each one sees only their own."
              />
            </Card>
          )}
          {waiting.map((d) => (
            <Card key={d.deal_id}>
              <input type="hidden" name={`title-${d.deal_id}`} value={d.title} />
              <input type="hidden" name={`last-${d.deal_id}`} value={d.last_percent ?? 0} />
              <label className="flex items-start gap-3">
                <input type="checkbox" name="loan" value={d.deal_id} defaultChecked className="mt-1.5 h-4 w-4 accent-ink-900" />
                <span className="text-lg font-semibold text-ink-900">
                  <span className="sr-only">Send for </span>
                  {d.title}
                </span>
              </label>
              <div className="mt-3 grid gap-4">
                <MonthlyFactsList facts={d.facts} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Work complete (%)" name={`percent-${d.deal_id}`} inputMode="numeric" defaultValue={d.last_percent === null ? undefined : String(d.last_percent)} hint={d.last_percent === null ? "How much of the whole project is done." : "From your last update. Change it if the work has moved on."} />
                  <Field label="Running late by (months)" name={`delay-${d.deal_id}`} inputMode="numeric" hint="0 if on time. A delay stays on the record." />
                </div>
                <Field label="What happened, in your own words" name={`body-${d.deal_id}`} as="textarea" rows={3} hint="Leave out names, addresses and bank details." />
              </div>
            </Card>
          ))}
          <p className="text-sm text-ink-700">
            Each investor sees their own loan only. The facts from the loan record go with your words and cannot be changed. Once sent, an update can be corrected but not edited or deleted.
          </p>
          <div>
            <Button type="submit">Send the ticked updates</Button>
          </div>
        </ActionForm>
      ) : (
        <Notice title={`Every update for ${monthLabel(month)} has been sent`}>The next drafts arrive on the 1st.</Notice>
      )}
      {sent.length > 0 && (
        <section aria-labelledby="h-sent" className="grid gap-3">
          <h2 id="h-sent" className="text-lg font-semibold text-ink-900">
            Sent for {monthLabel(month)}
          </h2>
          <p className="text-sm text-ink-700">We do not send emails yet. If you want the investor to have it today, copy it and send it yourself.</p>
          {sent.map((d) => (
            <Card key={d.deal_id} className="grid gap-3 text-sm">
              <div>
                <h3 className="font-semibold text-ink-900">
                  <Link href={`/app/deals/${d.deal_id}#updates`} className="underline underline-offset-2">
                    {d.title}
                  </Link>
                </h3>
                <p className="text-ink-600">
                  Sent {formatDate(d.sent_at!)}. {progressLine(d.sent_percent!, d.sent_delay!)}.
                </p>
              </div>
              {d.sent_body ? (
                <>
                  <p className="whitespace-pre-line break-words text-ink-700">{d.sent_body}</p>
                  {d.corrections.map((c) => (
                    <p key={c} className="whitespace-pre-line break-words text-ink-700">
                      <span className="font-semibold">Correction:</span> {c}
                    </p>
                  ))}
                  <CopyButton about={d.title} text={monthlyUpdateText({ title: d.title, month: d.month, percent: d.sent_percent!, delay: d.sent_delay!, body: d.sent_body, corrections: d.corrections, facts: d.facts }, BRAND)} />
                </>
              ) : (
                <p className="text-ink-700">Our staff removed this wording.</p>
              )}
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}

export default function MonthlyUpdatesPage() {
  return (
    <>
      <PageHeader title="Monthly updates" sub="On the 1st, a draft is ready for each investor, filled in from the loan record. Add your own words, check it and send." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
