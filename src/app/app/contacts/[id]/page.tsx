import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { ContactNoteRow } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { CONTACT_STAGE, introStage } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { Button, Card, Field, PageHeader, PageSkeleton, SectionTitle, Select } from "@/components/ui";
import { addContactNoteAction, changeContactNoteAction, saveContactAction } from "../actions";

export const metadata: Metadata = { title: "Investor" };

const KIND: Record<ContactNoteRow["kind"], string> = { note: "Note", task: "Task", meeting: "Meeting" };

function Note({ n }: { n: ContactNoteRow }) {
  return (
    <li className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="whitespace-pre-line break-words">{n.body}</p>
        <p className="text-ink-500">
          {KIND[n.kind]}
          {n.due_on ? `, ${n.kind === "task" ? "by" : "on"} ${formatDate(n.due_on)}` : ""}. Written {formatDate(n.created_at)}.{n.done_at ? ` Done ${formatDate(n.done_at)}.` : ""}
        </p>
      </div>
      <ActionForm action={changeContactNoteAction} label={`Change: ${n.body.slice(0, 40)}`}>
        <input type="hidden" name="noteId" value={n.id} />
        <div className="flex gap-2">
          {n.kind === "task" && (
            <Button type="submit" name="action" value={n.done_at ? "undone" : "done"} variant="secondary" size="sm">
              {n.done_at ? "Not done" : "Done"}
            </Button>
          )}
          <Button type="submit" name="action" value="delete" variant="ghost" size="sm">
            Delete
          </Button>
        </div>
      </ActionForm>
    </li>
  );
}

async function Content({ params }: PageProps<"/app/contacts/[id]">) {
  const { id } = await params;
  const { supabase } = await requireMember(`/app/contacts/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: contacts } = await supabase.rpc("my_contacts");
  const c = contacts?.find((x) => x.id === id);
  if (!c) notFound();
  const [{ data: notes }, { data: intros }, { data: deals }] = await Promise.all([
    supabase.from("operator_contact_notes").select("*").eq("contact_id", id).order("created_at", { ascending: false }),
    supabase.rpc("my_introductions"),
    c.loan_ids.length ? supabase.from("my_deals").select("id, title, status").in("id", c.loan_ids) : { data: [] },
  ]);
  const theirs = (intros ?? []).filter((i) => i.contact_id === id);
  const tasks = (notes ?? []).filter((n) => n.kind === "task" && !n.done_at);
  const rest = (notes ?? []).filter((n) => !tasks.includes(n));
  return (
    <>
      <PageHeader
        title={c.label}
        sub={
          <>
            <Link href="/app/contacts" className="underline">
              My investors
            </Link>
            . {c.named ? "" : "You will see their name if you both accept an introduction. "}
            {c.last_contact_at ? `Last contact ${formatDateTime(c.last_contact_at)}.` : "No messages yet."}
          </>
        }
        actions={<TonePill tone="neutral">{CONTACT_STAGE[c.stage]}</TonePill>}
      />
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr] lg:items-start">
        <div className="grid min-w-0 gap-5">
          <Card>
            <SectionTitle>To do</SectionTitle>
            {tasks.length ? (
              <ul className="divide-y divide-line" aria-label="Tasks">
                {tasks.map((n) => (
                  <Note key={n.id} n={n} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">Nothing to do.</p>
            )}
          </Card>
          <Card>
            <SectionTitle>Notes and meetings</SectionTitle>
            <ActionForm action={addContactNoteAction} label="Add a note">
              <input type="hidden" name="contactId" value={id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="What it is" name="kind" value="note" options={Object.entries(KIND).map(([key, label]) => ({ key, label }))} />
                <Field label="Date, for a task or a meeting" name="dueOn" type="date" />
              </div>
              <Field label="Your words" name="body" as="textarea" rows={3} hint="Write only what you would be happy for them to read. They may have a legal right to ask you for a copy." />
              <div>
                <Button type="submit" variant="secondary">
                  Add
                </Button>
              </div>
            </ActionForm>
            {rest.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-t border-line" aria-label="Notes">
                {rest.map((n) => (
                  <Note key={n.id} n={n} />
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="grid min-w-0 gap-5">
          <Card>
            <SectionTitle>Where you are</SectionTitle>
            <ActionForm action={saveContactAction} label="Where you are" keepValues>
              <input type="hidden" name="contactId" value={id} />
              <Select label="Stage" name="stage" value={c.stage} options={Object.entries(CONTACT_STAGE).map(([key, label]) => ({ key, label }))} />
              <Field label="Follow up on" name="followUp" type="date" defaultValue={c.follow_up_on ?? ""} />
              <Field label="Labels" name="tags" defaultValue={c.tags.join(", ")} hint="Up to 8, with commas between them." />
              <div>
                <Button type="submit" variant="secondary">
                  Save
                </Button>
              </div>
            </ActionForm>
          </Card>
          {theirs.length > 0 && (
            <Card>
              <SectionTitle>Introductions</SectionTitle>
              <ul className="grid gap-3 text-sm" aria-label="Introductions with them">
                {theirs.map((i) => (
                  <li key={i.id}>
                    <Link href={`/app/introductions/${i.id}`} className="font-semibold underline underline-offset-4">
                      {i.listing_title}
                    </Link>
                    <p className="text-ink-500">
                      {introStage(i).label}. {i.status === "accepted" && <Link href={`/app/introductions/${i.id}#papers`} className="underline">What they can open</Link>}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {Boolean(deals?.length) && (
            <Card>
              <SectionTitle>Loans</SectionTitle>
              <ul className="grid gap-2 text-sm" aria-label="Loans with them">
                {deals!.map((d) => (
                  <li key={d.id}>
                    <Link href={`/app/deals/${d.id}`} className="font-semibold underline underline-offset-4">
                      {d.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export default function ContactPage(props: PageProps<"/app/contacts/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
