import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate, formatPounds } from "@/lib/format";
import { LISTING_STATUS } from "@/lib/listings";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Your listings" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/listings");
  if (!ctx.roles.includes("operator"))
    return (
      <Notice kind="warn">
        Listings are for operators. Add that role from{" "}
        <Link className="underline" href="/app/onboarding">
          your roles
        </Link>
        .
      </Notice>
    );
  const [{ data: listings, error }, { data: access }] = await Promise.all([
    supabase.from("listings").select("*").order("updated_at", { ascending: false }),
    supabase.rpc("my_feature_access"),
  ]);
  return (
    <div className="grid gap-4">
      {access?.[0]?.sandbox && <Notice title="Test login">This login is for trying the service with made-up people. Only other test logins can see your listings.</Notice>}
      {!access?.[0]?.listings && (
        <Notice kind="gated" title="Listings are not shown to investors yet">
          You can write a listing and have it checked now. Investors cannot see it until our written regulatory advice is in place.
        </Notice>
      )}
      <div>
        <Link href="/app/listings/new" className={buttonClass("primary")}>
          List a development
        </Link>
      </div>
      {error ? (
        <Notice kind="warn">Your listings could not be loaded. Please try again.</Notice>
      ) : listings?.length ? (
        <ul className="grid gap-3" aria-label="Your listings">
          {listings.map((l) => (
            <li key={l.id}>
              <Card className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/app/listings/${l.id}`} className="break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                    {l.title || "Untitled draft"}
                  </Link>
                  <p className="mt-0.5 text-sm text-ink-500">
                    Seeking {formatPounds(l.funding_sought)}. Last changed {formatDate(l.updated_at)}.
                  </p>
                </div>
                <TonePill tone={LISTING_STATUS[l.status].tone}>{LISTING_STATUS[l.status].label}</TonePill>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="text-center text-sm text-ink-700">No listings yet. You can save a draft and come back to it.</Card>
      )}
    </div>
  );
}

export default function ListingsPage() {
  return (
    <>
      <PageHeader title="Your listings" sub="Describe a development, have it checked by our staff, and see where each listing has got to." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
