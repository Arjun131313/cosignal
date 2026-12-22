import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { NextSetupStep } from "@/components/setup-steps";
import { ProfileForm } from "../forms";

export const metadata: Metadata = { title: "Your profile" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/profile");
  const { data } = await supabase.from("profiles").select("full_name, country, location, bio").eq("id", ctx.userId).maybeSingle();
  return (
    <div className="grid gap-4">
      <Card>
        <ProfileForm
          defaults={{ fullName: data?.full_name ?? ctx.fullName, country: data?.country ?? "", location: data?.location ?? "", bio: data?.bio ?? "" }}
        />
      </Card>
      <NextSetupStep after="profile" />
      <p className="text-sm text-ink-500">
        Email: {ctx.email ?? "not recorded"}.
        {ctx.roles.includes("operator") && (
          <>
            {" "}
            <Link className="underline" href={`/operators/${ctx.userId}`}>
              See your operator profile as members see it
            </Link>
            .
          </>
        )}
      </p>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Your profile" sub="Use your full legal name. For operators, we compare it with the directors listed at Companies House." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
