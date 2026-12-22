import type { Metadata } from "next";
import { Suspense } from "react";
import { companiesHouseMode } from "@/lib/companies-house/client";
import { requireMember } from "@/lib/session";
import { CompanyResult } from "@/components/company-result";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { NextSetupStep } from "@/components/setup-steps";
import { CompanyCheckForm } from "./form";

export const metadata: Metadata = { title: "Company check" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/company");
  if (!ctx.roles.includes("operator")) {
    return <Notice>Company checks are for operators. Add the operator role from <a className="underline" href="/app/onboarding">your roles</a> to use them.</Notice>;
  }
  const fixtureMode = companiesHouseMode() === "fixture";
  const { data: company } = await supabase.from("companies").select("*").eq("owner_id", ctx.userId).order("checked_at", { ascending: false }).limit(1).maybeSingle();
  const { data: officers } = company ? await supabase.from("company_officers").select("*").eq("company_id", company.id) : { data: [] };

  return (
    <div className="grid gap-6">
      {fixtureMode && (
        <Notice kind="gated" title="Test mode">
          Company checks use fictional test companies, not Companies House. Results are labelled as test data.
        </Notice>
      )}
      <Card>
        <CompanyCheckForm fixtureMode={fixtureMode} />
      </Card>
      <NextSetupStep after="company" />
      {company ? <CompanyResult company={company} officers={officers ?? []} /> : <p className="text-sm text-ink-500">No company checked yet.</p>}
    </div>
  );
}

export default function CompanyPage() {
  return (
    <>
      <PageHeader
        title="Company check"
        sub="We read your company's public record: status, officers, insolvency history and charges. Members see a summary on your operator profile."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
