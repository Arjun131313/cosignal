import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { ROLE_LABELS } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

async function Dashboard() {
  const { supabase, ctx } = await requireMember("/app");
  const isOperator = ctx.roles.includes("operator");
  const { data: companyCheck } = isOperator
    ? await supabase.from("verification_checks").select("status, checked_at").eq("user_id", ctx.userId).eq("kind", "company").order("checked_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  const steps = [
    { done: ctx.roles.length > 0, label: "Choose your roles", href: "/app/onboarding" },
    { done: Boolean(ctx.fullName), label: "Complete your profile", href: "/app/profile" },
    { done: ctx.currentLevel === "aal2", label: isOperator ? "Set up two-step sign-in (required for operators)" : "Set up two-step sign-in (recommended)", href: "/app/account/security" },
    ...(isOperator ? [{ done: Boolean(companyCheck), label: "Check your company on Companies House", href: "/app/company" }] : []),
  ];

  return (
    <>
      <PageHeader
        title={ctx.fullName ? `Welcome, ${ctx.fullName.split(" ")[0]}` : "Welcome"}
        sub={ctx.activeRole ? `You are viewing ${ROLE_LABELS[ctx.activeRole].label.toLowerCase()} tools.` : undefined}
      />
      <Card>
        <SectionTitle>Getting set up</SectionTitle>
        <ul className="grid gap-2">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-sm">
              <span className="flex items-center gap-2">
                {s.done ? <CheckCircle2 size={16} className="text-signal-600" aria-hidden="true" /> : <Circle size={16} className="text-ink-400" aria-hidden="true" />}
                {s.label}
                <span className="sr-only">{s.done ? "(done)" : "(to do)"}</span>
              </span>
              <Link href={s.href} className="text-ink-700 underline">
                {s.done ? "Review" : "Start"}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      {(ctx.roles.includes("operator") || ctx.roles.includes("investor")) && (
        <Card className="mt-6">
          <SectionTitle>Loan records</SectionTitle>
          <p className="text-sm text-ink-700">Record a loan you have already agreed privately and tick off each step together. A step counts only when both of you confirm it.</p>
          <Link href="/app/deals" className="mt-3 inline-block text-sm text-ink-700 underline">
            Go to your loan records
          </Link>
        </Card>
      )}
    </>
  );
}

export default function AppHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
