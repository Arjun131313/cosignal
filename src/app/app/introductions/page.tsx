import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { INTRO_STATUS, iAsked, otherLabel } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { IntroductionsOff } from "@/components/introductions-off";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Introductions" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/introductions");
  const [{ data: access }, { data: intros, error }] = await Promise.all([supabase.rpc("my_feature_access"), supabase.rpc("my_introductions")]);
  const investor = ctx.roles.includes("investor");
  const operator = ctx.roles.includes("operator");
  return (
    <div className="grid gap-4">
      {!access?.[0]?.introductions && <IntroductionsOff />}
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
      {error ? (
        <Notice kind="warn">Your introductions could not be loaded. Please try again.</Notice>
      ) : intros?.length ? (
        <ul className="grid gap-3" aria-label="Your introductions">
          {intros.map((i) => (
            <li key={i.id}>
              <Card className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/app/introductions/${i.id}`} className="break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                    {otherLabel(i)}: {i.listing_title}
                  </Link>
                  <p className="mt-0.5 text-sm text-ink-500">
                    {iAsked(i) ? "You asked" : "They asked"} on {formatDate(i.created_at)}
                    {i.status === "requested" && !iAsked(i) ? ". Waiting for your answer." : "."}
                  </p>
                </div>
                <TonePill tone={INTRO_STATUS[i.status].tone}>{INTRO_STATUS[i.status].label}</TonePill>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="text-center text-sm text-ink-700">No introductions yet.</Card>
      )}
    </div>
  );
}

export default function IntroductionsPage() {
  return (
    <>
      <PageHeader title="Introductions" sub="One side asks, the other decides. You can message each other only after both of you agree." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
