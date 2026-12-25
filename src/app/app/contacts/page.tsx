import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { CONTACT_STAGE, filterContacts, isContactStage, relationshipFigures } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "My investors" };

async function Content({ searchParams }: Pick<PageProps<"/app/contacts">, "searchParams">) {
  const { supabase, ctx } = await requireMember("/app/contacts");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">This page is for operators.</Notice>;
  const sp = await searchParams;
  const one = (v: unknown) => (typeof v === "string" ? v.slice(0, 100) : "");
  const q = one(sp.q);
  const tag = one(sp.label);
  const stage = isContactStage(sp.stage) ? sp.stage : "";
  const [{ data: contacts, error }, { data: intros }] = await Promise.all([supabase.rpc("my_contacts"), supabase.rpc("my_introductions")]);
  if (error || !contacts) return <Notice kind="warn">Your investors could not be loaded. Please try again.</Notice>;
  if (!contacts.length)
    return (
      <Card className="text-sm text-ink-700">
        Nobody yet. An investor appears here once one of you asks for an introduction, or once you share a loan record.
      </Card>
    );
  const rows = filterContacts(contacts, { q, stage, tag });
  const tags = [...new Set(contacts.flatMap((c) => c.tags))].sort();
  const today = new Date().toISOString().slice(0, 10);
  const n = relationshipFigures(intros ?? [], contacts);
  const figures: [string, string | number][] = [
    ["Waiting for your answer", n.waiting],
    ["Asked you for an introduction", n.asked],
    ["Accepted by both", n.accepted],
    ["You usually answer", n.usualAnswer ?? "Not enough answers yet"],
    ["Share a loan record with you", n.lenders],
    ["Share more than one", n.repeat],
  ];
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 sm:grid-cols-3">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-ink-600">{label}</dt>
            <dd className="font-semibold tabular-nums text-ink-900">{value}</dd>
          </div>
        ))}
      </dl>
      <form role="search" className="grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end">
        <label className="grid gap-1.5 text-sm font-semibold">
          Search
          <input name="q" defaultValue={q} placeholder="Name, reference, project or label" className="control" />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Stage
          <select name="stage" defaultValue={stage} className="control">
            <option value="">Any</option>
            {Object.entries(CONTACT_STAGE).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Label
          <select name="label" defaultValue={tag} className="control">
            <option value="">Any</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Show
        </Button>
      </form>
      {rows.length ? (
        <Card flush>
          <ul className="divide-y divide-line" aria-label="Your investors">
            {rows.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <Link href={`/app/contacts/${c.id}`} className="break-words font-semibold text-ink-900 underline-offset-4 hover:underline">
                    {c.label}
                  </Link>
                  <p className="mt-0.5 break-words text-sm text-ink-500">
                    {[
                      c.developments.join(", "),
                      c.loan_ids.length ? `${c.loan_ids.length} ${c.loan_ids.length === 1 ? "loan" : "loans"}` : "",
                      c.open_tasks ? `${c.open_tasks} ${c.open_tasks === 1 ? "task" : "tasks"} to do` : "",
                      c.last_contact_at ? `last contact ${formatDate(c.last_contact_at)}` : "",
                      ...c.tags,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {c.follow_up_on && <p className={c.follow_up_on <= today ? "text-sm font-semibold text-amber-700" : "text-sm text-ink-600"}>Follow up {c.follow_up_on <= today ? "was due" : "on"} {formatDate(c.follow_up_on)}</p>}
                </div>
                <TonePill tone="neutral">{CONTACT_STAGE[c.stage]}</TonePill>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="text-center text-sm text-ink-700">Nobody matches that.</Card>
      )}
      <p className="text-sm text-ink-500">We never tell you who looked at or saved your projects, or how many people did. That is private to investors.</p>
    </div>
  );
}

export default function ContactsPage({ searchParams }: PageProps<"/app/contacts">) {
  return (
    <>
      <PageHeader title="My investors" sub="People you have an introduction or a loan with, and your own notes about each. Only you can see this." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
