import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { MyIntroductionRow } from "@/lib/database.types";
import { isUuid } from "@/lib/ids";
import { introActions, introNote, introStage, otherLabel, sharedLines } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { LiveRefresh } from "@/components/live-refresh";
import { ReportForm } from "@/components/report-form";
import { Parts } from "@/components/tabs";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { blockAction, changeIntroductionAction, markIntroductionAction, reportIntroductionAction, sendIntroductionMessageAction } from "../actions";
import { Conversation } from "./conversation";
import { Meetings } from "./meetings";
import { Papers } from "./papers";
import { Progress } from "./progress";

export const metadata: Metadata = { title: "Introduction" };

/** What the operator was shown with the request, in the same words for both sides. */
function Shown({ i }: { i: MyIntroductionRow }) {
  const lines = sharedLines(i.shared);
  if (i.started_by !== "investor" || (!lines.length && i.side === "operator" && i.status !== "requested")) return null;
  return (
    <Card>
      <SectionTitle>{i.side === "operator" ? "What this investor chose to show you" : "What you showed the operator"}</SectionTitle>
      <dl className="grid gap-1 text-sm">
        <div>
          <dt className="inline text-ink-500">Reference: </dt>
          <dd className="inline">{i.investor_ref}</dd>
        </div>
        {lines.map((l) => (
          <div key={l.label}>
            <dt className="inline text-ink-500">{l.label}: </dt>
            <dd className="inline">{l.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-500">
        {i.side === "operator"
          ? "This is what they told us they look for, on the day they asked. On that day they were an approved member: our staff had looked at who they are and at proof of funds. That may have changed since. It is not a credit check, and it does not mean they can or will lend to you."
          : "Copied on the day you asked, so later changes to your preferences do not show. Amounts are never shared."}
      </p>
    </Card>
  );
}

async function Content({ params, searchParams }: PageProps<"/app/introductions/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMember(`/app/introductions/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: mine } = await supabase.rpc("my_introductions");
  const i = mine?.find((x) => x.id === id);
  if (!i) notFound();
  const accepted = i.status === "accepted";
  const waiting = i.status === "requested";
  const investor = i.side === "investor";
  const asked = i.side !== i.started_by;
  const [{ data: newest, error: messagesError }, { data: files, error: filesError }, { data: ticks }, { data: meetings }, { data: events }] = await Promise.all([
    supabase.from("introduction_messages").select("*").eq("introduction_id", id).order("id", { ascending: false }).limit(200),
    accepted ? supabase.rpc("introduction_files", { p_introduction_id: id }) : { data: [], error: null },
    investor && accepted ? supabase.from("introduction_checklist").select("item, answer").eq("introduction_id", id) : { data: [] },
    supabase.from("introduction_meetings").select("*").eq("introduction_id", id).order("starts_at"),
    supabase.from("introduction_events").select("*").eq("introduction_id", id).order("id"),
  ]);
  if (i.unread > 0 && !messagesError) await supabase.rpc("mark_introduction", { p_introduction_id: id, p_mark: "read" });
  const messages = (newest ?? []).slice().reverse();
  const questions = messages.filter((m) => m.kind === "question").length;
  const who = otherLabel(i);
  const actions = introActions(i);
  const stage = introStage(i);
  const hidden = <input type="hidden" name="introductionId" value={id} />;

  const answer = actions.length > 0 && (
    <ActionForm action={changeIntroductionAction} label="Answer or end this introduction">
      {hidden}
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button key={a.action} type="submit" name="action" value={a.action} variant={a.action === "accept" ? "primary" : a.action === "end" ? "danger" : "secondary"}>
            {a.label}
          </Button>
        ))}
      </div>
      {accepted && <p className="text-sm text-ink-500">Ending closes messages and the document room for both of you, and cancels any meeting or viewing still to come. It cannot be undone.</p>}
    </ActionForm>
  );

  const talk = (
    <Card>
      <SectionTitle>Messages</SectionTitle>
      {messagesError ? (
        <Notice kind="warn">Messages could not be loaded. Please try again.</Notice>
      ) : (
        <Conversation id={id} messages={messages} side={i.side} who={who} readUpTo={i.they_read_up_to} files={files ?? []} open={accepted || (waiting && !asked)} />
      )}
      {accepted && (
        <ActionForm action={sendIntroductionMessageAction} label="Send a message" className="mt-5 border-t border-line pt-5">
          {hidden}
          <Field label="Message" name="body" as="textarea" rows={3} hint="Never send bank details, passwords or sign-in codes. We will never ask for them." />
          <div>
            <Button type="submit">Send</Button>
          </div>
        </ActionForm>
      )}
      {waiting && asked && questions < 3 && (
        <details className="fold mt-5 border-t border-line pt-5 text-sm">
          <summary>Ask something before you answer</summary>
          <ActionForm action={sendIntroductionMessageAction} label="Ask something before you answer" className="mt-3 max-w-xl">
            {hidden}
            <Field label="Your question" name="body" as="textarea" rows={2} hint={`You can ask ${3 - questions} more. ${investor ? "The operator still does not see your name." : "They answer by reference, so do not ask for a name or contact details."}`} />
            <div>
              <Button type="submit" variant="secondary">
                Send question
              </Button>
            </div>
          </ActionForm>
        </details>
      )}
      <p className="mt-4 text-sm text-ink-500">Our staff cannot read these messages in the app. If one of you reports a message, staff see only that message.</p>
    </Card>
  );

  return (
    <>
      <PageHeader
        title={who}
        sub={
          <>
            About {investor && !i.listing_live ? i.listing_title : <Link className="underline" href={investor ? `/app/discover/${i.listing_id}` : `/app/listings/${i.listing_id}`}>{i.listing_title}</Link>}
            {i.other_company ? `, ${i.other_company}` : ""}. {introNote(i)}
          </>
        }
        actions={<TonePill tone={stage.tone}>{stage.label}</TonePill>}
      />
      <div className="grid gap-5">
        {(accepted || waiting) && <LiveRefresh />}
        {sp.reported === "1" && <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>}
        {sp.reported === "0" && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        {accepted ? (
          <Parts
            label="Introduction"
            parts={[
              { id: "messages", label: "Messages", content: talk },
              { id: "papers", label: "Papers", content: filesError ? <Notice kind="warn">The document room could not be loaded. Please try again.</Notice> : <Papers id={id} files={files ?? []} side={i.side} live={i.listing_live} /> },
              { id: "meetings", label: "Meetings", content: <Meetings id={id} meetings={meetings ?? []} side={i.side} /> },
              {
                id: "progress",
                label: "Progress",
                content: (
                  <div className="grid gap-5">
                    <Progress i={i} events={events ?? []} ticks={ticks ?? []} />
                    <Shown i={i} />
                    {answer}
                  </div>
                ),
              },
            ]}
          />
        ) : (
          <>
            {waiting && (
              <Notice>
                {investor && i.started_by === "operator"
                  ? "The operator sees your reference and what your preferences say you look for, not your name. They see your name only if you accept."
                  : investor
                  ? "The operator sees your reference, what you wrote and what you chose to show, not your name. They see your name only once both of you have agreed to the introduction."
                  : i.started_by === "operator"
                    ? "The investor can see who you are. You will see their name only if they accept."
                    : "You will see this investor's name if you accept."}
              </Notice>
            )}
            {waiting && answer}
            <Shown i={i} />
            {talk}
          </>
        )}
        <Card>
          <SectionTitle>This conversation</SectionTitle>
          <ActionForm action={markIntroductionAction} label="This conversation">
            {hidden}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" name="mark" value={i.pinned ? "unpin" : "pin"} variant="secondary" size="sm">
                {i.pinned ? "Unpin" : "Pin to the top"}
              </Button>
              <Button type="submit" name="mark" value={i.archived ? "unarchive" : "archive"} variant="secondary" size="sm">
                {i.archived ? "Bring back" : "Put away"}
              </Button>
              <Button type="submit" name="mark" value={i.muted ? "unmute" : "mute"} variant="secondary" size="sm">
                {i.muted ? "Turn message alerts on" : "Mute message alerts"}
              </Button>
              {i.contact_id && (
                <Link href={`/app/contacts/${i.contact_id}`} className="self-center text-sm text-ink-700 underline underline-offset-4">
                  Your private notes on this investor
                </Link>
              )}
            </div>
            <p className="text-sm text-ink-500">Only you see these choices. Once you have both accepted, the other side can see how far you have read.</p>
          </ActionForm>
          <ReportForm action={reportIntroductionAction} hidden={{ introductionId: id }} what="this introduction" />
          <details className="fold mt-3 text-sm">
            <summary>Block this person</summary>
            <ActionForm action={blockAction} label="Block this person" className="mt-3 max-w-xl">
              {hidden}
              <p className="text-ink-700">This ends every introduction between you, and neither of you can find or ask the other. We do not tell them you blocked them, but they are told the introduction ended. You can unblock them later, but what has ended stays ended. Loan records you share stay as they are.</p>
              <label className="flex items-start gap-3">
                <input type="checkbox" name="sure" className="mt-0.5 h-4 w-4 accent-ink-900" />
                <span>Yes, block them</span>
              </label>
              <div>
                <Button type="submit" variant="danger" size="sm">
                  Block
                </Button>
              </div>
            </ActionForm>
          </details>
        </Card>
      </div>
    </>
  );
}

export default function IntroductionPage(props: PageProps<"/app/introductions/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
