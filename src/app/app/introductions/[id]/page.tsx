import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { DILIGENCE } from "@/lib/introductions";
import { INTRO_STATUS, formatSize, introActions, introNote, otherLabel } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { ReportForm } from "@/components/report-form";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass, cx } from "@/components/ui";
import { changeIntroductionAction, reportIntroductionAction, saveChecklistAction, sendIntroductionMessageAction } from "../actions";

export const metadata: Metadata = { title: "Introduction" };

async function Content({ params, searchParams }: PageProps<"/app/introductions/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMember(`/app/introductions/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: mine } = await supabase.rpc("my_introductions");
  const i = mine?.find((x) => x.id === id);
  if (!i) notFound();
  const accepted = i.status === "accepted";
  const investor = i.side === "investor";
  const [{ data: newest, error: messagesError }, { data: files, error: filesError }, { data: ticks }] = await Promise.all([
    supabase.from("introduction_messages").select("*").eq("introduction_id", id).order("id", { ascending: false }).limit(200),
    accepted ? supabase.rpc("introduction_files", { p_introduction_id: id }) : { data: [], error: null },
    investor && accepted ? supabase.from("introduction_checklist").select("item").eq("introduction_id", id) : { data: [] },
  ]);
  const messages = (newest ?? []).slice().reverse();
  const who = otherLabel(i);
  const actions = introActions(i);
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
        actions={<TonePill tone={INTRO_STATUS[i.status].tone}>{INTRO_STATUS[i.status].label}</TonePill>}
      />
      <div className="grid gap-5">
        {sp.reported === "1" && <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>}
        {sp.reported === "0" && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        {i.status === "requested" && (
          <Notice>
            {investor
              ? "The operator sees your reference and what you wrote, not your name. They see your name only once both of you have agreed to the introduction."
              : i.started_by === "operator"
                ? "The investor can see who you are. You will see their name only if they accept."
                : "You will see this investor's name if you accept. We have not checked whether they can lend."}
          </Notice>
        )}
        <Card>
          <SectionTitle>Messages</SectionTitle>
          {messagesError ? (
            <Notice kind="warn">Messages could not be loaded. Please try again.</Notice>
          ) : (
            <ol className="grid gap-3" aria-label="Conversation">
              {messages.map((m) => {
                const own = m.sender === i.side;
                return (
                  <li key={m.id} className={cx("max-w-[85%]", own && "ml-auto")}>
                    <div className={cx("rounded-md px-4 py-2.5 text-sm", own ? "bg-ink-900 text-white" : "border border-line bg-paper text-ink-900")}>
                      <p className={cx("text-xs", own ? "text-ink-200" : "text-ink-500")}>
                        {own ? "You" : who}, {formatDateTime(m.created_at)}
                      </p>
                      <p className="whitespace-pre-line break-words">{m.removed_at ? "Removed by our staff after a report." : m.body}</p>
                    </div>
                    {!own && !m.removed_at && <ReportForm action={reportIntroductionAction} hidden={{ introductionId: id, messageId: String(m.id) }} what="this message" compact />}
                  </li>
                );
              })}
            </ol>
          )}
          {accepted && (
            <ActionForm action={sendIntroductionMessageAction} label="Send a message" className="mt-5 border-t border-line pt-5">
              <input type="hidden" name="introductionId" value={id} />
              <Field label="Message" name="body" as="textarea" rows={3} hint="Never send bank details, passwords or sign-in codes. We will never ask for them." />
              <div>
                <Button type="submit">Send</Button>
              </div>
            </ActionForm>
          )}
          <p className="mt-4 text-sm text-ink-500">Our staff cannot read these messages in the app. If one of you reports a message, staff see only that message.</p>
        </Card>
        {accepted && (
          <Card>
            <SectionTitle>Document room</SectionTitle>
            <p className="mb-3 text-sm text-ink-700">
              {investor
                ? "These papers come from the operator. We have not checked that they are accurate. The operator can see when you last opened each one."
                : "The investor can download these. You can see when they last opened each one. To add or delete a file, take the listing down to edit; staff check it again."}
            </p>
            {filesError ? (
              <Notice kind="warn">The document room could not be loaded. Please try again.</Notice>
            ) : files?.length ? (
              <ul className="divide-y divide-line" aria-label="Files">
                {files.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm">
                    <span className="min-w-0 break-words">
                      {/* A plain link: each opening is logged, so it must never be fetched ahead of a click. */}
                      <a href={`/app/files/${f.id}`} className="font-semibold underline underline-offset-4">
                        {f.file_name}
                      </a>{" "}
                      <span className="text-ink-500">
                        {f.kind}, {formatSize(f.size_bytes)}
                      </span>
                    </span>
                    <span className="text-ink-500">{f.last_opened_at ? `Last opened by ${investor ? "you" : "the investor"} ${formatDateTime(f.last_opened_at)}` : "Not opened yet"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">{i.listing_live ? "No files in this room." : "The listing is being edited or checked, so the room is closed for now."}</p>
            )}
          </Card>
        )}
        {accepted && investor && (
          <Card>
            <SectionTitle>Your own checklist</SectionTitle>
            <ActionForm action={saveChecklistAction} label="Your own checklist" keepValues>
              <input type="hidden" name="introductionId" value={id} />
              {DILIGENCE.map((d) => (
                <label key={d.key} className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name={d.key} defaultChecked={ticks?.some((t) => t.item === d.key)} className="mt-0.5 h-4 w-4 accent-ink-900" />
                  <span>{d.label}</span>
                </label>
              ))}
              <div>
                <Button type="submit" variant="secondary">
                  Save checklist
                </Button>
              </div>
            </ActionForm>
          </Card>
        )}
        {accepted && (
          <Card>
            <SectionTitle>If you agree terms</SectionTitle>
            <p className="text-sm text-ink-700">
              Agree the terms between yourselves, with your own solicitors. We never set terms and never hold or move money. Then one of you starts a loan record and sends the other the code, and you both confirm each step.
            </p>
            <Link href={`/app/deals/new?introduction=${id}`} className={buttonClass("secondary", "md", "mt-4")}>
              Start a loan record
            </Link>
          </Card>
        )}
        {actions.length > 0 && (
          <ActionForm action={changeIntroductionAction} label="Answer or end this introduction">
            <input type="hidden" name="introductionId" value={id} />
            <div className="flex flex-wrap gap-2">
              {actions.map((a) => (
                <Button key={a.action} type="submit" name="action" value={a.action} variant={a.action === "accept" ? "primary" : a.action === "end" ? "danger" : "secondary"}>
                  {a.label}
                </Button>
              ))}
            </div>
            {accepted && <p className="text-sm text-ink-500">Ending closes messages and the document room for both of you.</p>}
          </ActionForm>
        )}
        <ReportForm action={reportIntroductionAction} hidden={{ introductionId: id }} what="this introduction" />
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
