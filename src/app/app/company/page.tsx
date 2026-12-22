import type { Metadata } from "next";
import { Suspense } from "react";
import { businessStatement } from "@/lib/business";
import { companiesHouseMode } from "@/lib/companies-house/client";
import { requireMember } from "@/lib/session";
import { CompanyResult } from "@/components/company-result";
import { Card, Notice, PageHeader, PageSkeleton, ScopedBadge, SectionTitle } from "@/components/ui";
import { NextSetupStep } from "@/components/setup-steps";
import { BusinessPanel } from "./form";
import { CompanyLetter } from "./letter";

export const metadata: Metadata = { title: "Your business" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/company");
  if (!ctx.roles.includes("operator")) {
    return <Notice>This page is for operators. Add the operator role from <a className="underline" href="/app/onboarding">your roles</a> to use it.</Notice>;
  }
  const fixtureMode = companiesHouseMode() === "fixture";
  const [{ data: company }, { data: business }] = await Promise.all([
    supabase.from("companies").select("*").eq("owner_id", ctx.userId).order("checked_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("operator_businesses").select("*").eq("user_id", ctx.userId).maybeSingle(),
  ]);
  const statement = business && businessStatement({ ...business, business_saved_at: business.updated_at });
  const [{ data: officers }, { data: letters }] = company
    ? await Promise.all([supabase.from("company_officers").select("*").eq("company_id", company.id), supabase.rpc("my_company_letters")])
    : [{ data: [] }, { data: [] }];

  return (
    <div className="grid gap-6">
      {fixtureMode && (
        <Notice kind="gated" title="Test mode">
          Company checks use fictional test companies, not Companies House. Results are labelled as test data.
        </Notice>
      )}
      <Card>
        <BusinessPanel fixtureMode={fixtureMode} saved={business} />
      </Card>
      <NextSetupStep after="company" />
      {company && <CompanyLetter company={company} letter={letters?.find((l) => l.company_id === company.id) ?? null} />}
      {statement && (
        <Card>
          <SectionTitle>What your profile says</SectionTitle>
          <ScopedBadge ok={false} {...statement} />
        </Card>
      )}
      {company ? <CompanyResult company={company} officers={officers ?? []} /> : !statement && <p className="text-sm text-ink-500">No company checked yet.</p>}
    </div>
  );
}

export default function CompanyPage() {
  return (
    <>
      <PageHeader
        title="Your business"
        sub="For a company, we read its public record: status, officers, insolvency history and charges. If you have no company, tell us who you trade as. Members see a summary on your operator profile."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
