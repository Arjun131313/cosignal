import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatMonth, formatPounds } from "@/lib/format";
import { totalCost } from "@/lib/past-projects";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Past projects" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/projects");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">This page is for operators.</Notice>;
  const [{ data: projects, error }, { data: access }] = await Promise.all([
    supabase.from("past_projects").select("*").eq("operator_id", ctx.userId).order("ended_on", { ascending: false }),
    supabase.rpc("my_feature_access"),
  ]);
  return (
    <>
      <PageHeader title="Past projects" sub="What you have finished before, in your own words and figures. Always shown as self-reported, and kept apart from your loan track record, which only loans can change."
        actions={
          <>
            <Link href={`/operators/${ctx.userId}`} className={buttonClass("secondary")}>
              See my profile
            </Link>
            <Link href="/app/projects/new" className={buttonClass("primary")}>
              Add a past project
            </Link>
          </>
        }
      />
      <div className="grid gap-4">
        {!access?.[0]?.listings && (
          <Notice kind="gated" title="Investors cannot see these yet">
            You can add your projects now. They appear on your profile if listings open to investors. Listings stay switched off until we have written specialist regulatory advice.
          </Notice>
        )}
        {error ? (
          <Notice kind="warn">Your projects could not be loaded. Please try again.</Notice>
        ) : projects?.length ? (
          <ul className="grid gap-3" aria-label="Your past projects">
            {projects.map((p) => (
              <li key={p.id}>
                <Card className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/app/projects/${p.id}`} className="break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                      {p.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-600">
                      {p.town}, {formatMonth(p.started_on)} to {formatMonth(p.ended_on)}. Total cost {formatPounds(totalCost(p))}.
                    </p>
                  </div>
                  <TonePill tone="neutral">{p.status === "added" ? "On your profile" : "Draft"}</TonePill>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card className="text-center text-sm text-ink-700">No past projects yet. Start with your most recent one, and include any that went badly.</Card>
        )}
      </div>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
