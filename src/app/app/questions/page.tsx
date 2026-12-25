import type { Metadata } from "next";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { QuestionsForm } from "./form";

export const metadata: Metadata = { title: "About me" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/questions");
  if (!ctx.roles.includes("investor")) return <Notice kind="warn">This page is for investors.</Notice>;
  const [{ data: a, error }, { data: profile }] = await Promise.all([
    supabase.from("investor_profiles").select("*").eq("user_id", ctx.userId).maybeSingle(),
    supabase.from("profiles").select("country").eq("id", ctx.userId).maybeSingle(),
  ]);
  if (error) return <Notice kind="warn">Your answers could not be loaded. Please refresh the page.</Notice>;
  return (
    <div className="grid gap-5">
      <Notice title="Operators never see these answers">
        If you apply to be approved, the staff who check you see your range and investor category, because proof of funds is checked against them. Your country is saved to your profile, which staff can access. The answers are not a check on you, advice, or a decision about what suits you. We have not decided how investor categories will work, and will take written specialist regulatory advice first.
      </Notice>
      {a && <p className="text-sm text-ink-600">You last answered on {formatDate(a.updated_at)}. We keep the date you answered the risk questions, not the answers, so they start empty if you come back.</p>}
      <QuestionsForm saved={{ country: profile?.country ?? "", experience: a?.experience ?? "", category: a?.category ?? "", capitalBand: a?.capital_band ?? "" }} />
    </div>
  );
}

export default function QuestionsPage() {
  return (
    <>
      <PageHeader title="About me" sub="A few questions about your experience, and whether you know the main risks of lending to a property project." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
