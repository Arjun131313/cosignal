import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { MyIntroductionRow } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { iAsked, introStage, otherLabel } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { IntroductionsOff } from "@/components/introductions-off";
import { Button, Card, Notice, PageHeader, PageSkeleton, buttonClass, cx } from "@/components/ui";
import { unblockAction } from "./actions";

export const metadata: Metadata = { title: "Introductions" };

const VIEWS = {
  open: { label: "Open", keep: (i: MyIntroductionRow) => !i.archived && (i.status === "requested" || i.status === "accepted") },
  you: { label: "Waiting for you", keep: (i: MyIntroductionRow) => i.status === "requested" && (iAsked(i) ? i.question_open : !i.question_open) },
  closed: { label: "Closed", keep: (i: MyIntroductionRow) => !i.archived && i.status !== "requested" && i.status !== "accepted" },
  away: { label: "Put away", keep: (i: MyIntroductionRow) => i.archived },
} as const;
type View = keyof typeof VIEWS;

function Row({ i }: { i: MyIntroductionRow }) {
  const stage = introStage(i);
  return (
    <li className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="min-w-0">
        <Link href={`/app/introductions/${i.id}`} className={cx("break-words text-ink-900 underline-offset-4 hover:underline", i.unread ? "font-bold" : "font-semibold")}>
          {otherLabel(i)}: {i.listing_title}
        </Link>
        {i.unread > 0 && (
          <span className="ml-2 inline-flex rounded-full bg-ink-900 px-2 text-xs font-semibold text-white">
            {i.unread}
            <span className="sr-only"> unread</span>
          </span>
        )}
        <p className="mt-0.5 text-sm text-ink-500">
          {i.pinned && "Pinned. "}
          {iAsked(i) ? "You asked" : "They asked"} on {formatDate(i.created_at)}. Last activity {formatDate(i.last_at)}.{i.next_meeting_at && ` Next arranged: ${formatDateTime(i.next_meeting_at)}.`}
        </p>
      </div>
      <TonePill tone={stage.tone}>{stage.label}</TonePill>
    </li>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/app/introductions">, "searchParams">) {
  const { supabase, ctx } = await requireMember("/app/introductions");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const view: View = typeof sp.view === "string" && Object.hasOwn(VIEWS, sp.view) ? (sp.view as View) : "open";
  const [{ data: access }, { data: intros, error }, { data: hits }, { data: blocks }] = await Promise.all([
    supabase.rpc("my_feature_access"),
    supabase.rpc("my_introductions"),
    q.length > 1 ? supabase.rpc("search_introduction_messages", { p_words: q }) : { data: null },
    supabase.from("member_blocks").select("id, label, created_at").order("created_at"),
  ]);
  const investor = ctx.roles.includes("investor");
  const operator = ctx.roles.includes("operator");
  const rows = (intros ?? []).filter(VIEWS[view].keep);
  return (
    <div className="grid gap-4">
      {!access?.[0]?.introductions && <IntroductionsOff />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {investor && (
            <>
              <Link href="/app/discover" className={buttonClass("secondary")}>
                See developments
              </Link>
              <Link href="/app/preferences" className={buttonClass("secondary")}>
                What I look for
              </Link>
            </>
          )}
          {operator && (
            <Link href="/app/investors" className={buttonClass("secondary")}>
              Find investors
            </Link>
          )}
        </div>
        {Boolean(intros?.length) && (
          <form role="search" className="flex gap-2">
            <input name="q" defaultValue={q} minLength={2} maxLength={100} aria-label="Search your messages" placeholder="Search your messages" className="control" />
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        )}
      </div>
      {error ? (
        <Notice kind="warn">Your introductions could not be loaded. Please try again.</Notice>
      ) : q.length > 1 ? (
        <Card>
          <h2 className="font-semibold">{hits?.length ? `Messages with “${q}”` : `No message has “${q}” in it`}</h2>
          <ul className="mt-3 divide-y divide-line text-sm" aria-label="Messages found">
            {hits?.map((h) => {
              const i = intros?.find((x) => x.id === h.introduction_id);
              return (
                i && (
                  <li key={h.message_id} className="py-3">
                    <Link href={`/app/introductions/${i.id}`} className="font-semibold underline underline-offset-4">
                      {otherLabel(i)}: {i.listing_title}
                    </Link>
                    <p className="mt-1 line-clamp-3 break-words text-ink-700">{h.body}</p>
                    <p className="text-ink-500">
                      {h.sender === i.side ? "You" : "They"} wrote this on {formatDateTime(h.created_at)}
                    </p>
                  </li>
                )
              );
            })}
          </ul>
          <Link href="/app/introductions" className="mt-3 inline-block text-sm underline underline-offset-4">
            Clear the search
          </Link>
        </Card>
      ) : intros?.length ? (
        <>
          <nav aria-label="Which introductions" className="flex flex-wrap gap-2">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <Link key={v} href={v === "open" ? "/app/introductions" : `/app/introductions?view=${v}`} aria-current={v === view ? "page" : undefined} className={buttonClass(v === view ? "primary" : "secondary", "sm")}>
                {VIEWS[v].label} ({intros.filter(VIEWS[v].keep).length})
              </Link>
            ))}
          </nav>
          {rows.length ? (
            <Card flush>
              <ul className="divide-y divide-line" aria-label="Your introductions">
                {rows.map((i) => (
                  <Row key={i.id} i={i} />
                ))}
              </ul>
            </Card>
          ) : (
            <Card className="text-center text-sm text-ink-700">Nothing here.</Card>
          )}
        </>
      ) : (
        <Card className="text-center text-sm text-ink-700">No introductions yet.</Card>
      )}
      {Boolean(blocks?.length) && (
        <details className="fold text-sm">
          <summary>People you blocked ({blocks!.length})</summary>
          <ul className="mt-3 grid gap-3" aria-label="People you blocked">
            {blocks!.map((b) => (
              <li key={b.id}>
                <ActionForm action={unblockAction} label={`Unblock ${b.label}`} className="!flex flex-wrap items-center gap-3">
                  <input type="hidden" name="blockId" value={b.id} />
                  <span>
                    {b.label}, since {formatDate(b.created_at)}
                  </span>
                  <Button type="submit" variant="secondary" size="sm">
                    Unblock
                    <span className="sr-only"> {b.label}</span>
                  </Button>
                </ActionForm>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function IntroductionsPage({ searchParams }: PageProps<"/app/introductions">) {
  return (
    <>
      <PageHeader title="Introductions" sub="One side asks, the other decides, and can put up to three questions first. Messages open fully once both of you agree." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
