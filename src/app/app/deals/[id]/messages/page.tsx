import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, formatDateTime } from "@/lib/format";
import { PARTY_LABELS, REMOVED_MESSAGE, otherParty } from "@/lib/milestones";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, cx } from "@/components/ui";
import { ReportForm } from "@/components/report-form";
import { MessageForm } from "../../forms";
import { reportLoanMessageAction } from "../../update-actions";

export const metadata: Metadata = { title: "Messages" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params, searchParams }: PageProps<"/app/deals/[id]/messages">) {
  const { id } = await params;
  const { reported } = await searchParams;
  const { supabase, ctx } = await requireMember(`/app/deals/${encodeURIComponent(id)}/messages`);
  if (!UUID.test(id)) notFound();
  const { data: deal } = await supabase.from("my_deals").select("*").eq("id", id).maybeSingle();
  if (!deal) notFound();
  const theirName = deal.counterparty_name || `The ${PARTY_LABELS[otherParty(deal.my_side)].toLowerCase()}`;
  // Newest 200 messages, shown oldest first.
  const { data } = deal.status === "active" ? await supabase.from("deal_messages").select("*").eq("deal_id", id).order("id", { ascending: false }).limit(200) : { data: [] };
  const { data: closedAt } = await supabase.rpc("other_side_closed_at", { p_deal_id: id });
  const { data: paused } = await supabase.rpc("other_side_paused", { p_deal_id: id });
  const messages = (data ?? []).slice().reverse();

  return (
    <>
      <PageHeader
        title="Messages"
        sub={
          <>
            About{" "}
            <Link href={`/app/deals/${id}`} className="underline">
              {deal.title}
            </Link>
            , with {theirName}.
          </>
        }
      />
      <div className="grid gap-4">
        {reported === "1" && <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>}
        {reported === "0" && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        <Notice title="Keep it safe">
          Only you and {theirName} can see these messages here. Our staff cannot open them in the app. If one of you reports a message, staff see a copy of that one and can remove it. Neither of you can edit or delete a message. Never send bank details, passwords or sign-in codes here: we will never ask for them.
        </Notice>
        {paused && !closedAt && <Notice kind="warn">Our staff have paused their account, so they cannot read messages for now. They will see what you send if it opens again.</Notice>}
        {deal.status !== "active" ? (
          <Notice kind="warn">Messages open once both of you have joined the record.</Notice>
        ) : (
          <>
            <Card>
              {messages.length ? (
                <ol className="grid gap-3" aria-label="Conversation">
                  {messages.map((m) => {
                    const mine = m.sender_id === ctx.userId;
                    return (
                      <li key={m.id} className={cx("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm", mine ? "ml-auto rounded-br-md bg-ink-900 text-white" : "rounded-bl-md border border-line bg-paper text-ink-900")}>
                        <p className={cx("text-xs", mine ? "text-ink-200" : "text-ink-500")}>
                          {mine ? "You" : theirName}, {formatDateTime(m.created_at)}
                        </p>
                        <p className="whitespace-pre-line break-words">{m.body}</p>
                        {!mine && m.body !== REMOVED_MESSAGE && <ReportForm action={reportLoanMessageAction} hidden={{ dealId: id, messageId: String(m.id) }} what="this message" compact />}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-sm text-ink-500">No messages yet.</p>
              )}
            </Card>
            {closedAt ? (
              <Notice>They closed their account on {formatDate(closedAt)}, so you can no longer send messages.</Notice>
            ) : (
              <Card>
                <MessageForm dealId={id} />
              </Card>
            )}
          </>
        )}
      </div>
    </>
  );
}

export default function MessagesPage(props: PageProps<"/app/deals/[id]/messages">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
