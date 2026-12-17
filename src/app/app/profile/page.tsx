import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { ProfileForm } from "../forms";

export const metadata: Metadata = { title: "Your profile" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/profile");
  const { data } = await supabase.from("profiles").select("full_name, country, location, bio, phone_verified").eq("id", ctx.userId).maybeSingle();
  return (
    <div className="grid gap-4">
      <Card>
        <ProfileForm
          defaults={{ fullName: data?.full_name ?? ctx.fullName, country: data?.country ?? "", location: data?.location ?? "", bio: data?.bio ?? "" }}
        />
      </Card>
      <p className="text-sm text-ink-500">
        Phone number: {data?.phone_verified ? "verified" : "not verified yet"}. Email: {ctx.email ?? "not recorded"}.
        {ctx.roles.includes("operator") && (
          <>
            {" "}
            <Link className="underline" href={`/operators/${ctx.userId}`}>
              See your public operator profile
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
      <PageHeader title="Your profile" sub="Your name should match your ID, so company records can be matched to you." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
