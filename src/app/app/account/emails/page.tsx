import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { saveEmailChoicesAction } from "./actions";

export const metadata: Metadata = { title: "Emails" };

const HOW_OFTEN = [
  ["immediate", "Straight away", "Soon after something happens. Several of the same kind close together arrive as one email."],
  ["daily", "Once a day", "How many new alerts you have not read. No email if there are none."],
  ["weekly", "Once a week", "The same, on Monday mornings."],
  ["never", "Never", "Only on the site."],
] as const;

const KINDS = [
  ["introductions", "Introductions"],
  ["messages", "Messages"],
  ["loans", "Loans, repayments and reviews"],
  ["discovery", "New operators and projects (finding people is not open yet)"],
] as const;

async function Content() {
  const { supabase, ctx } = await requireMember("/app/account/emails");
  const [{ data: c, error }, { data: on }] = await Promise.all([supabase.from("email_choices").select("*").maybeSingle(), supabase.rpc("emails_on")]);
  if (error) return <Notice kind="warn">Your choices could not be loaded. Please refresh the page.</Notice>;
  return (
    <div className="grid max-w-3xl gap-5">
      {!on && <Notice title="We do not send these emails yet">You can choose now, and your choices apply from the day we start. Until then, everything is under Notifications.</Notice>}
      <Card>
        <ActionForm action={saveEmailChoicesAction} label="Your email choices" className="gap-7" keepValues>
          <fieldset>
            <legend className="font-semibold text-ink-900">How often should we email {ctx.email}?</legend>
            <div className="mt-3 grid gap-3">
              {HOW_OFTEN.map(([key, title, text]) => (
                <label key={key} className="flex items-start gap-3">
                  <input type="radio" name="howOften" value={key} defaultChecked={(c?.how_often ?? "immediate") === key} className="mt-1 h-4 w-4 accent-ink-900" />
                  <span>
                    <span className="font-medium text-ink-900">{title}</span>
                    <span className="block text-sm text-ink-600">{text}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold text-ink-900">About what?</legend>
            <div className="mt-3 grid gap-2.5">
              {KINDS.map(([key, title]) => (
                <label key={key} className="flex items-center gap-3">
                  <input type="checkbox" name={key} defaultChecked={c?.[key] ?? true} className="h-4 w-4 accent-ink-900" />
                  {title}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-sm text-ink-600">We always email you about your checks, your sign-in and anything our staff decide about your account. No email says who or how much: you sign in to see that. This is separate from our news list.</p>
          <div>
            <Button type="submit">Save</Button>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

export default function EmailsPage() {
  return (
    <>
      <PageHeader title="Emails" sub="Which alerts reach you by email, and how often." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
