import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { RolesForm } from "../forms";

export const metadata: Metadata = { title: "Choose your roles" };

async function Content() {
  const { ctx } = await requireMember("/app/onboarding");
  return (
    <div className="grid gap-5">
      <RolesForm current={ctx.roles} />
      <Notice>Operators must set up two-step sign-in with an authenticator app before using operator tools.</Notice>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <>
      <PageHeader title="How will you use it?" sub="You can hold more than one role and switch between them from the header." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
