import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate, formatPounds } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { MembersOnly, isApproved } from "@/components/members-only";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Developments" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/discover");
  const [{ data: listings, error }, { data: access }] = await Promise.all([supabase.rpc("live_listings"), supabase.rpc("my_feature_access")]);
  if (!ctx.roles.includes("investor"))
    return (
      <Notice kind="warn">
        This page is for investors. Add that role from{" "}
        <Link className="underline" href="/app/onboarding">
          your roles
        </Link>
        .
      </Notice>
    );
  if (!access?.[0]?.listings)
    return (
      <Notice kind="gated" title="Real developments are not shown yet">
        <p>We will not show real developments to investors until we have written regulatory advice. You can explore the marketplace now with fictional operators and developments.</p>
        <Link href="/marketplace" className={buttonClass("secondary", "sm", "mt-3")}>
          Explore the demonstration
        </Link>
      </Notice>
    );
  if (!(await isApproved(supabase, "investor"))) return <MembersOnly supabase={supabase} />;
  return (
    <div className="grid gap-4">
      {access[0].sandbox && <Notice title="Test login">You are seeing listings made by other test logins. Every person and project here is made up.</Notice>}
      <Notice>
        Every figure is the operator&apos;s own and has not been checked by us. Your capital is at risk. We never hold or move money, set terms or give advice.
      </Notice>
      {error ? (
        <Notice kind="warn">Developments could not be loaded. Please try again.</Notice>
      ) : listings?.length ? (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Developments">
          {listings.map((l) => (
            <li key={l.id}>
              <Card className="h-full">
                <p className="text-sm text-ink-500">
                  {l.strategy}, {l.town}, {l.region}
                </p>
                <Link href={`/app/discover/${l.id}`} className="mt-1 block break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                  {l.title}
                </Link>
                <p className="mt-1 text-sm text-ink-700">{l.company_name ?? l.operator_name}</p>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-ink-500">Funding sought</dt>
                    <dd className="num font-semibold">{formatPounds(l.funding_sought)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Loan length</dt>
                    <dd className="num font-semibold">{l.duration_months} months</dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs text-ink-500">Self-reported. Published {formatDate(l.published_at)}.</p>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="text-center text-sm text-ink-700">No developments are published right now.</Card>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <>
      <PageHeader title="Developments" sub="Projects operators have listed, checked by our staff before publishing. That is not an assessment of the project or its risk." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
