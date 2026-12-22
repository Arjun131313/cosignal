import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { X } from "lucide-react";
import { MEMBER_ROLES } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { NOT_ASKED, NOT_ASKED_NOTE, UPLOADS } from "@/lib/setup";
import { loadSetup } from "@/lib/setup-facts";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { LoanInvites } from "@/components/loan-invites";
import { SetupSteps } from "@/components/setup-steps";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Getting started" };

async function Content() {
  const { ctx } = await requireMember("/app/start");
  const setup = await loadSetup();
  const first = ctx.fullName.split(" ")[0];
  const trades = ctx.roles.includes("operator") || ctx.roles.includes("investor");
  const side = MEMBER_ROLES.filter((r) => ctx.roles.includes(r)).join(" and ");
  // Someone with both roles gets the operator's answer, which covers both.
  const uploads = UPLOADS[ctx.roles.includes("operator") ? "operator" : (ctx.roles[0] ?? "investor")];
  if (!setup) return <Notice kind="warn">Your steps could not be loaded. Please refresh the page.</Notice>;
  const { steps, progress } = setup;
  const optional = steps.filter((s) => s.optional);
  return (
    <>
      <PageHeader
        title={progress.left ? `${first ? `${first}, here` : "Here"} is what happens next` : "You are set up"}
        sub={
          !trades
            ? "Builder accounts are open, but there is nothing for you to do here yet."
            : progress.left
              ? `You joined as an ${side}. ${progress.left === 1 ? "There is one thing" : `There are ${progress.left} things`} to do, and you can stop and come back at any time.`
              : "Everything we need from you is done. Your dashboard shows anything that needs an answer."
        }
        actions={progress.left ? undefined : <Link href="/app" className={buttonClass("primary")}>Go to your dashboard</Link>}
      />
      <LoanInvites />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid gap-6">
          {progress.needed > 0 && (
            <Card>
              <SectionTitle aside={<span className="num text-sm text-ink-600">{`${progress.done} of ${progress.needed} done`}</span>}>Your steps</SectionTitle>
              <SetupSteps steps={steps.filter((s) => !s.optional)} nextKey={progress.next?.key} label="Your steps" />
              <p className="mt-6 border-t border-line pt-4 text-xs text-ink-600">{RECORD_ONLY_NOTE} Lending puts your money at risk. Take independent legal advice before you agree a loan.</p>
            </Card>
          )}
          {optional.length > 0 && (
            <Card>
              <SectionTitle aside={<span className="text-sm text-ink-600">Only if you want to</span>}>Optional</SectionTitle>
              <SetupSteps steps={optional} label="Optional steps" numbered={false} />
            </Card>
          )}
        </div>
        <div className="grid gap-6">
          <Card>
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-900">What do I upload?</h2>
            <p className="mt-2 text-sm text-ink-700">{uploads}</p>
            <p className="mt-5 text-sm font-semibold text-ink-900">We do not ask for</p>
            <ul className="mt-2 grid gap-1.5 text-sm text-ink-700">
              {NOT_ASKED.map((x) => (
                <li key={x} className="flex gap-2">
                  <X size={16} className="mt-0.5 shrink-0 text-ink-400" aria-hidden="true" /> {x}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-ink-600">{NOT_ASKED_NOTE}</p>
          </Card>
          <Card>
            <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-900">What is not open yet</h2>
            <p className="mt-2 text-sm text-ink-700">
              Finding new people to lend to or borrow from. Real listings and introductions stay off until we have written specialist regulatory advice. You can explore the marketplace now with fictional people and
              projects.
            </p>
            <Link href="/marketplace" className={buttonClass("secondary", "sm", "mt-4")}>
              Explore the demonstration
            </Link>
          </Card>
          <p className="text-sm text-ink-600">
            Joined on the wrong side?{" "}
            <Link href="/app/onboarding" className="underline underline-offset-4">
              Change your role
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}

export default function StartPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading your steps" />}>
      <Content />
    </Suspense>
  );
}
