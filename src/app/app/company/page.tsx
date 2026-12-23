import type { Metadata } from "next";
import { Suspense } from "react";
import { businessStatement } from "@/lib/business";
import { companiesHouseMode } from "@/lib/companies-house/client";
import { requireMember } from "@/lib/session";
import { changeLine } from "@/lib/company-watch";
import { formatDate } from "@/lib/format";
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
  const { data: changes } = await supabase.from("company_changes").select("*").eq("operator_id", ctx.userId).order("id", { ascending: false }).limit(20);
  const [{ data: officers }, { data: letters }] = company
    ? await Promise.all([supabase.from("company_officers").select("*").eq("company_id", company.id), supabase.rpc("my_company_letters")])
    : [{ data: [] }, { data: [] }];

  // Once something is saved, what we found comes first and the form to change it comes last.
  const known = Boolean(company || statement);
  const form = (
    <Card>
      {known ? (
        <details className="fold">
          <summary>Check again or change it</summary>
          <div className="mt-4">
            <BusinessPanel fixtureMode={fixtureMode} saved={business} />
          </div>
        </details>
      ) : (
        <BusinessPanel fixtureMode={fixtureMode} saved={business} />
      )}
    </Card>
  );

  return (
    <div className="grid gap-6">
      {fixtureMode && (
        <Notice kind="gated" title="Test mode">
          Company checks use fictional test companies, not Companies House. Results are labelled as test data.
        </Notice>
      )}
      {!known && form}
      <NextSetupStep after="company" />
      {company && <CompanyResult company={company} officers={officers ?? []} />}
      {company && <CompanyLetter company={company} letter={letters?.find((l) => l.company_id === company.id) ?? null} />}
      {statement && (
        <Card>
          <SectionTitle>What your profile says</SectionTitle>
          <ScopedBadge ok={false} {...statement} />
        </Card>
      )}
      {changes && changes.length > 0 && (
        <Card>
          <SectionTitle>What has changed on your company&rsquo;s record</SectionTitle>
          <ul className="grid gap-1 text-sm">
            {changes.map((c) => (
              <li key={c.id}>
                {changeLine(c)}. <span className="text-ink-500">Company {c.company_number}, noticed {formatDate(c.noticed_at)}{c.source === "fixture" ? ", test data" : ""}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-500">Investors with a loan record with you see these too. They are differences we noticed between two reads of its record. If Companies House has it wrong, correct it with them. If we show it wrongly, tell us.</p>
        </Card>
      )}
      {known && form}
    </div>
  );
}

export default function CompanyPage() {
  return (
    <>
      <PageHeader
        title="Your business"
        sub="Tell us your company, or who you trade as. Members see a summary on your operator profile."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
