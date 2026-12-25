import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { STRENGTHS, WISHES, strengthOf, type FitKey, type Strength } from "@/lib/discover";
import { PROPERTY_TYPES, REGIONS, SECURITY, STRATEGIES } from "@/lib/marketplace/types";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { IntroductionsOff } from "@/components/introductions-off";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { savePreferencesAction } from "../introductions/actions";

export const metadata: Metadata = { title: "What I look for" };

const NOTES: Partial<Record<FitKey, string>> = {
  amount: "Private: operators are never shown this. We compare it with the smallest loan a project takes and the total it seeks.",
  borrowing: "All borrowing, including the new loans, as a share of what the operator expects the finished property to be worth.",
  projects: "How many finished projects the operator has written down. These are self-reported.",
};

function Choices({ legend, name, options, chosen }: { legend: string; name: string; options: readonly string[]; chosen: string[] }) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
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

/** One thing an investor looks for, and how much it matters. */
function Wish({ wish, value, note, children }: { wish: (typeof WISHES)[number]; value: Strength; note?: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-line pt-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-semibold text-ink-900">{wish.label}</h2>
        <fieldset>
          <legend className="sr-only">{`${wish.label}: how much it matters`}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {STRENGTHS.map((s) => (
              <label key={s.key} className="flex items-center gap-1.5 text-sm">
                <input type="radio" name={`strength_${wish.key}`} value={s.key} defaultChecked={value === s.key} className="h-4 w-4 accent-ink-900" />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {note && <p className="text-sm text-ink-600">{note}</p>}
      {children}
    </section>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/app/preferences");
  if (!ctx.roles.includes("investor")) return <Notice kind="warn">This page is for investors.</Notice>;
  const [{ data: p }, { data: access }] = await Promise.all([supabase.from("investor_preferences").select("*").maybeSingle(), supabase.rpc("my_feature_access")]);
  const pair = (a: ReactNode, b: ReactNode) => (
    <div className="grid gap-4 sm:grid-cols-2">
      {a}
      {b}
    </div>
  );
  const number = (label: string, name: string, value: number | null | undefined) => <Field label={label} name={name} inputMode="numeric" defaultValue={value?.toString()} />;
  const fields: Record<FitKey, ReactNode> = {
    regions: <Choices legend="Areas" name="regions" options={REGIONS} chosen={p?.regions ?? []} />,
    strategies: <Choices legend="Kinds of project" name="strategies" options={STRATEGIES} chosen={p?.strategies ?? []} />,
    property_types: <Choices legend="Property types" name="propertyTypes" options={PROPERTY_TYPES} chosen={p?.property_types ?? []} />,
    months: pair(number("Shortest loan (months)", "monthsMin", p?.months_min ?? 6), number("Longest loan (months)", "monthsMax", p?.months_max ?? 24)),
    amount: pair(number("Smallest amount in one project (£)", "amountMin", p?.amount_min), number("Largest amount in one project (£)", "amountMax", p?.amount_max)),
    security: <Choices legend="Security" name="security" options={SECURITY} chosen={p?.security ?? []} />,
    borrowing: pair(number("Most borrowing (% of finished value)", "borrowingMax", p?.borrowing_max), null),
    projects: pair(number("Past projects listed, at least", "projectsMin", p?.projects_min), null),
  };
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
                They see {p ? `your reference (${p.ref})` : "a random reference"}, the kinds of project, areas and loan length below, and whether an identity check passed. They never see your name unless an introduction is accepted, and never your documents, balances or how much you might lend.
              </span>
            </span>
          </label>
          <p className="text-sm text-ink-700">
            A project that misses a <strong>must have</strong> is never called a match. If it misses something <strong>preferred</strong>, it is shown and we say what does not fit. <strong>Flexible</strong> is not looked at.
          </p>
          {WISHES.map((wish) => (
            <Wish key={wish.key} wish={wish} value={strengthOf(p, wish.key)} note={NOTES[wish.key]}>
              {fields[wish.key]}
            </Wish>
          ))}
          <section className="grid gap-3 border-t border-line pt-6">
            <h2 className="font-semibold text-ink-900">When your money is free</h2>
            <p className="text-sm text-ink-700">Private: operators and our staff never see this. If the date is still ahead, we remind you of it on each project. It does not change what matches.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Free from" name="fundsFrom" type="date" defaultValue={p?.funds_from ?? undefined} />
            </div>
          </section>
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
      <PageHeader title="What I look for" sub="Used to explain which projects fit, and which do not. You can change it at any time." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
