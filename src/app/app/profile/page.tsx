import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { siteUrl } from "@/lib/env";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { NextSetupStep } from "@/components/setup-steps";
import { AddressForm, ProfilePictures } from "../pictures/pictures";
import { ProfileForm } from "../forms";

export const metadata: Metadata = { title: "Your profile" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/profile");
  const { data } = await supabase.from("profiles").select("full_name, country, location, bio").eq("id", ctx.userId).maybeSingle();
  const operator = ctx.roles.includes("operator");
  const [{ data: pictures }, { data: address }] = operator
    ? await Promise.all([
        supabase.from("operator_pictures").select("id, kind, caption, ready_at").eq("operator_id", ctx.userId).neq("kind", "listing"),
        supabase.from("operator_addresses").select("address").eq("operator_id", ctx.userId).eq("current", true).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];
  return (
    <div className="grid gap-4">
      <Card>
        <ProfileForm
          defaults={{ fullName: data?.full_name ?? ctx.fullName, country: data?.country ?? "", location: data?.location ?? "", bio: data?.bio ?? "" }}
        />
      </Card>
      <NextSetupStep after="profile" />
      {operator && (
        <>
          <Card>
            <SectionTitle>Pictures on your profile</SectionTitle>
            <p className="mb-5 text-sm text-ink-700">Only people who can already see your profile see these: approved investors, people you deal with and our staff. They are never public. We do not check who is in a portrait, and your profile says so.</p>
            <ProfilePictures pictures={pictures ?? []} />
          </Card>
          <Card>
            <SectionTitle>Your profile address</SectionTitle>
            <p className="mb-4 text-sm text-ink-700">
              A short link for your email footer or card. Only people who can already see your profile can open it. Anyone can read the address itself, so choose one you are happy to share. You can choose it once you are approved.
              {address && (
                <>
                  {" "}
                  Yours is{" "}
                  <Link href={`/operators/${address.address}`} className="break-all font-semibold underline underline-offset-2">
                    {`${siteUrl().replace(/^https?:\/\//, "")}/operators/${address.address}`}
                  </Link>
                  .
                </>
              )}
            </p>
            <AddressForm current={address?.address ?? null} />
          </Card>
        </>
      )}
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
