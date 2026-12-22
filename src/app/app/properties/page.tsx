import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { savePropertyAction } from "./actions";

export const metadata: Metadata = { title: "Properties" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/properties");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">This page is for operators. Updates about your loans are on each loan record.</Notice>;
  const [{ data: properties, error }, { data: loans }, { data: updates }] = await Promise.all([
    supabase.from("properties").select("*").order("created_at", { ascending: false }),
    supabase.from("property_loans").select("property_id"),
    supabase.from("property_updates").select("property_id, percent_done, created_at").order("created_at", { ascending: false }),
  ]);
  if (error) return <Notice kind="warn">Your properties could not be loaded. Please try again.</Notice>;
  return (
    <div className="grid gap-6">
      {properties.length > 0 && (
        <ul className="grid gap-3" aria-label="Your properties">
          {properties.map((p) => {
            const n = loans?.filter((l) => l.property_id === p.id).length ?? 0;
            const last = updates?.find((u) => u.property_id === p.id);
            return (
              <li key={p.id}>
                <Card className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/app/properties/${p.id}`} className="break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-sm text-ink-600">
                      {p.town}. {n === 0 ? "No loans on it yet" : n === 1 ? "1 loan" : `${n} loans`}
                    </p>
                  </div>
                  <p className="text-sm text-ink-700">{last ? `${last.percent_done}% complete, updated ${formatDate(last.created_at)}` : "No update sent yet"}</p>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Card>
        <SectionTitle>Add a property</SectionTitle>
        <ActionForm action={savePropertyAction} label="Add a property" className="max-w-xl">
          <Field label="Name" name="name" hint="Only you see this, for example 'Mill Street, six flats'." />
          <Field label="Town" name="town" />
          <div>
            <Button type="submit">Add property</Button>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

export default function PropertiesPage() {
  return (
    <>
      <PageHeader title="Properties" sub="Put every loan on a building in one place, and write one update for all of its lenders. No lender is told about the others." />
      <Suspense fallback={<PageSkeleton label="Loading your properties" />}>
        <Content />
      </Suspense>
    </>
  );
}
