import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { HELP_KINDS, isHelpKind } from "@/lib/help";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { askForHelpAction } from "./actions";

export const metadata: Metadata = { title: "Help and complaints" };

const SELECT = "control";

async function Content({ searchParams }: PageProps<"/app/help">) {
  const { supabase } = await requireMember("/app/help");
  const { loan, about } = await searchParams;
  const [{ data: loans }, { data: requests, error }] = await Promise.all([
    supabase.from("my_deals").select("id, title").eq("status", "active").order("created_at", { ascending: false }),
    supabase.from("help_requests").select("id, ref, kind, deal_id, body, created_at, answer, answered_at").order("created_at", { ascending: false }).limit(50),
  ]);
  const chosen = loans?.find((l) => l.id === loan);
  const titleOf = new Map(loans?.map((l) => [l.id, l.title]));
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Write to our staff</SectionTitle>
        <p className="mb-4 text-sm text-ink-700">
          We can explain how a record works and look into a complaint. We do not decide who is right about a loan, change a loan record, or give legal or financial advice. We do not tell the other side of a loan that you wrote to us.
        </p>
        <ActionForm action={askForHelpAction} label="Write to our staff" className="max-w-xl">
          <div className="grid gap-1.5 text-sm font-semibold">
            <label htmlFor="help-kind">What is it about?</label>
            <select id="help-kind" name="kind" defaultValue={chosen ? "loan" : isHelpKind(about) ? about : "account"} className={SELECT}>
              {Object.entries(HELP_KINDS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {!!loans?.length && (
            <div className="grid gap-1.5 text-sm font-semibold">
              <label htmlFor="help-loan">Which loan?</label>
              <select id="help-loan" name="loan" defaultValue={chosen?.id ?? ""} className={SELECT}>
                <option value="">Not about one loan</option>
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Field label="Your message" name="body" as="textarea" rows={5} hint="Never send bank details, passwords, sign-in codes or identity documents." />
          <div>
            <Button type="submit">Send</Button>
          </div>
        </ActionForm>
      </Card>
      <Card>
        <SectionTitle>What you have sent</SectionTitle>
        {error ? (
          <Notice kind="warn">This could not be loaded. Please try again.</Notice>
        ) : requests?.length ? (
          <ol className="divide-y divide-line text-sm" aria-label="What you have sent">
            {requests.map((r) => (
              <li key={r.id} className="grid gap-2 py-4 first:pt-0 last:pb-0">
                <p>
                  <span className="font-semibold">{HELP_KINDS[r.kind]}</span>
                  {r.deal_id && titleOf.has(r.deal_id) && (
                    <>
                      {": "}
                      <Link href={`/app/deals/${r.deal_id}`} className="underline underline-offset-4">
                        {titleOf.get(r.deal_id)}
                      </Link>
                    </>
                  )}{" "}
                  <span className="text-ink-500">
                    {formatDateTime(r.created_at)}, reference {r.ref}
                  </span>
                </p>
                <p className="whitespace-pre-line break-words text-ink-700">{r.body}</p>
                {r.answer ? (
                  <div className="border-l-2 border-line pl-3">
                    <p className="font-semibold">
                      Our answer <span className="font-normal text-ink-500">{formatDateTime(r.answered_at)}</span>
                    </p>
                    <p className="whitespace-pre-line break-words text-ink-700">{r.answer}</p>
                  </div>
                ) : (
                  <p className="text-ink-500">Waiting for an answer.</p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-ink-500">Nothing yet.</p>
        )}
      </Card>
    </div>
  );
}

export default function HelpPage(props: PageProps<"/app/help">) {
  return (
    <>
      <PageHeader title="Help and complaints" sub="Write to our staff and read their answers." />
      <Suspense fallback={<PageSkeleton />}>
        <Content {...props} />
      </Suspense>
    </>
  );
}
