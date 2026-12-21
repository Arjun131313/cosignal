import type { Metadata } from "next";
import { Suspense } from "react";
import { REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { IntroductionsOff } from "@/components/introductions-off";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { savePreferencesAction } from "../introductions/actions";

export const metadata: Metadata = { title: "What I look for" };

function Choices({ legend, name, options, chosen }: { legend: string; name: string; options: readonly string[]; chosen: string[] }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o} defaultChecked={chosen.includes(o)} className="h-4 w-4 accent-ink-900" />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/app/preferences");
  if (!ctx.roles.includes("investor")) return <Notice kind="warn">This page is for investors.</Notice>;
  const [{ data: p }, { data: access }] = await Promise.all([supabase.from("investor_preferences").select("*").maybeSingle(), supabase.rpc("my_feature_access")]);
  return (
    <div className="grid gap-4">
      {!access?.[0]?.introductions && <IntroductionsOff />}
      <Card>
        <ActionForm action={savePreferencesAction} label="What I look for" className="gap-6" keepValues>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="findable" defaultChecked={p?.findable} className="mt-1 h-4 w-4 accent-ink-900" />
            <span>
              <span className="font-semibold">Let operators find me</span>
              <span className="block text-sm text-ink-700">
                They see {p ? `your reference (${p.ref})` : "a random reference"}, the choices below and whether an identity check passed. They never see your name unless an introduction is accepted, and never your documents, balances or how much you might lend.
              </span>
            </span>
          </label>
          <Choices legend="Kinds of project" name="strategies" options={STRATEGIES} chosen={p?.strategies ?? []} />
          <Choices legend="Regions" name="regions" options={REGIONS} chosen={p?.regions ?? []} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shortest loan (months)" name="monthsMin" inputMode="numeric" defaultValue={String(p?.months_min ?? 6)} />
            <Field label="Longest loan (months)" name="monthsMax" inputMode="numeric" defaultValue={String(p?.months_max ?? 24)} />
          </div>
          <div>
            <Button type="submit">Save</Button>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

export default function PreferencesPage() {
  return (
    <>
      <PageHeader title="What I look for" sub="Your choice whether operators can find you. You can change it at any time." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
