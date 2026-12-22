import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { answerContactAction } from "./actions";

export const metadata: Metadata = { title: "Contact form messages" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/messages">["searchParams"] }) {
  const { supabase } = await requireMember("/admin/messages");
  const sp = await searchParams;
  const [{ data: open, error }, { data: done }] = await Promise.all([
    supabase.from("contact_messages").select("*").eq("status", "open").order("created_at").limit(200),
    supabase.from("contact_messages").select("*").eq("status", "answered").order("answered_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="grid gap-5">
      <Notice>
        Reply from your work email account, never a personal one, then mark the message as answered. We have no email service yet, so nothing tells you when a message arrives: look here every day. Before you reset anyone&apos;s two-step sign-in, check who they are by another route.
      </Notice>
      {sp.done && <Notice>Marked as answered.</Notice>}
      {sp.error && <Notice kind="warn">Not saved. Say what you did in 5 to 1,000 characters, and check nobody has answered it already.</Notice>}
      {error && <Notice kind="warn">Messages could not be loaded.</Notice>}
      <h2 className="font-semibold">To answer ({open?.length ?? 0})</h2>
      {open?.map((m) => (
        <Card key={m.id}>
          <h3 className="font-semibold">{m.topic}</h3>
          <p className="break-words text-sm text-ink-600">
            {m.email}, {m.member_id ? "a member" : "not signed in, so the address is not confirmed"}. Sent {formatDateTime(m.created_at)}.
          </p>
          <blockquote className="mt-3 whitespace-pre-line break-words rounded-md bg-paper p-3 text-sm">{m.body}</blockquote>
          <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Your message to ${BRAND}: ${m.topic}`)}`} className={buttonClass("secondary", "sm", "mt-3")}>
            Reply by email
          </a>
          <form action={answerContactAction} className="mt-4 grid gap-2 border-t border-line pt-4">
            <input type="hidden" name="messageId" value={m.id} />
            <label htmlFor={`note-${m.id}`} className="text-sm font-semibold">
              What you did (staff only)
            </label>
            <textarea id={`note-${m.id}`} name="note" required minLength={5} maxLength={1000} rows={2} className="rounded-md border border-ink-200 px-3 py-2 text-sm" />
            <div>
              <Button type="submit" size="sm">
                Mark as answered
              </Button>
            </div>
          </form>
        </Card>
      ))}
      <h2 className="font-semibold">Answered recently ({done?.length ?? 0})</h2>
      {done?.map((m) => (
        <Card key={m.id} className="text-sm">
          <p className="font-semibold">
            {m.topic}: answered {formatDateTime(m.answered_at)}
          </p>
          <p className="break-words text-ink-600">{m.email}</p>
          <p className="mt-1 break-words">{m.staff_note}</p>
        </Card>
      ))}
      <Link href="/admin" className="text-sm underline">
        Back to the staff console
      </Link>
    </div>
  );
}

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <>
      <PageHeader title="Contact form messages" sub="From the contact form." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
