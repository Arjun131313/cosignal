"use client";

import { useActionState, useEffect } from "react";
import type { PastProjectProblem } from "@/lib/database.types";
import { PROPERTY_TYPES, REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import { ENDINGS, PROBLEMS, type ProjectFormValues } from "@/lib/past-projects";
import type { FormState } from "@/lib/validation";
import { UnsavedGuard } from "@/components/unsaved-guard";
import { Button, Field, FormMessage, Select } from "@/components/ui";
import { saveProjectAction } from "./actions";

const initial: FormState = {};

export function ProjectForm({ projectId, saved, added, wordingRemoved }: { projectId?: string; saved?: ProjectFormValues; added?: boolean; wordingRemoved?: boolean }) {
  const [state, action, pending] = useActionState(saveProjectAction, initial);
  useEffect(() => {
    // A full page load, on purpose. Next.js keeps pages you have left alive but hidden, so a client-side move
    // would leave this form behind with its old answers, ready to jump back here the next time it is opened.
    if (state.ok && state.redirectTo) window.location.replace(state.redirectTo);
  }, [state]);
  const e = state.fieldErrors ?? {};
  const val = (k: Exclude<keyof ProjectFormValues, "problems">) => state.values?.[k] ?? saved?.[k] ?? "";
  const ticked = (state.values ? state.values.problems.split(",") : (saved?.problems ?? [])) as PastProjectProblem[];
  const money = (label: string, name: "purchasePrice" | "worksCost" | "otherCosts" | "endValue", hint?: string) => <Field label={label} name={name} inputMode="numeric" defaultValue={val(name)} errors={e[name]} hint={hint} />;
  return (
    // The key makes the boxes pick up what was typed when the server sends the form back.
    <form action={action} noValidate className="grid gap-8" aria-label="Past project" key={JSON.stringify(state.values ?? {})}>
      <UnsavedGuard unsaved={Boolean(state.values) && !state.ok} />
      <input type="hidden" name="projectId" value={projectId ?? ""} />
      {added && <input type="hidden" name="added" value="yes" />}
      {wordingRemoved && <input type="hidden" name="wordingRemoved" value="yes" />}
      <FormMessage ok={state.ok} message={state.message} />
      <fieldset className="grid gap-4">
        <legend className="mb-3 text-lg font-semibold">The project</legend>
        {wordingRemoved ? (
          <input type="hidden" name="title" value={val("title")} />
        ) : (
          <Field label="Name" name="title" defaultValue={val("title")} errors={e.title} hint="For example: Mill conversion to four flats. Leave out street names." />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Strategy" name="strategy" value={val("strategy")} options={STRATEGIES} placeholder="Choose one" errors={e.strategy} />
          <Select label="Property type" name="propertyType" value={val("propertyType")} options={PROPERTY_TYPES} placeholder="Choose one" errors={e.propertyType} />
          <Field label="Town" name="town" defaultValue={val("town")} errors={e.town} />
          <Select label="Region" name="region" value={val("region")} options={REGIONS} placeholder="Choose one" errors={e.region} />
          <Field label="Month started" name="started" type="month" defaultValue={val("started")} errors={e.started} />
          <Field label="Month finished" name="ended" type="month" defaultValue={val("ended")} errors={e.ended} />
        </div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Costs and how it ended</legend>
        {money("Bought for (£)", "purchasePrice")}
        {money("Works (£)", "worksCost")}
        {money("Other costs (£)", "otherCosts", "Fees, finance, tax and anything else.")}
        <Select label="At the end it was" name="ending" value={val("ending")} options={ENDINGS} placeholder="Choose one" errors={e.ending} />
        {money("Sale price or value at the end (£)", "endValue", "Needed if you sold or refinanced it.")}
      </fieldset>
      <fieldset>
        <legend className="text-lg font-semibold">What went badly</legend>
        <p className="mt-1 text-sm text-ink-600">Tick everything that applies. {added ? "You can add to these, but not take one off." : "Once this is on your profile you cannot take a tick off, so be sure."} An honest record of what went wrong helps people judge the rest.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PROBLEMS.map((p) => {
            const fixed = added && saved?.problems.includes(p.key);
            return (
              <label key={p.key} className="flex items-center gap-2 text-sm">
                {fixed && <input type="hidden" name="problems" value={p.key} />}
                <input type="checkbox" name="problems" value={p.key} defaultChecked={fixed || ticked.includes(p.key)} disabled={fixed} className="h-4 w-4 accent-ink-900" />
                {p.label}
              </label>
            );
          })}
        </div>
        {wordingRemoved ? (
          <p className="mt-4 text-sm text-ink-600">Staff removed the wording, so you can correct the facts and figures only. To talk about it, write to us from the Contact page.</p>
        ) : (
          <div className="mt-4">
            <Field
              label="What happened"
              name="story"
              as="textarea"
              defaultValue={val("story")}
              errors={e.story}
              hint="Needed if you ticked anything above. Leave out rates, returns, guarantees and other people's names."
            />
          </div>
        )}
      </fieldset>
      {!added && (
        <div>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" name="accurate" aria-describedby={e.accurate ? "accurate-error" : undefined} aria-invalid={e.accurate ? true : undefined} className="mt-0.5 h-4 w-4 accent-ink-900" />
            <span>This is accurate and includes everything that went badly. I understand that once it is on my profile I can correct it but not delete it, unless I close my account.</span>
          </label>
          {e.accurate && (
            <p id="accurate-error" className="mt-1 text-sm text-rust-700">
              {e.accurate[0]}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {added ? (
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save correction"}
          </Button>
        ) : (
          <>
            <Button type="submit" name="intent" value="add" disabled={pending}>
              Add to my profile
            </Button>
            <Button type="submit" name="intent" value="draft" variant="secondary" disabled={pending}>
              Save draft
            </Button>
          </>
        )}
      </div>
    </form>
  );
}
