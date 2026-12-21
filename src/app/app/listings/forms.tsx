"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ListingDraft } from "@/lib/marketplace/listing-draft";
import { PROPERTY_TYPES, REGIONS, SECURITY, STAGES, STRATEGIES } from "@/lib/marketplace/types";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, cx } from "@/components/ui";
import { saveListingAction } from "./actions";

function Select({ label, name, value, options, placeholder, errors }: { label: string; name: string; value: string; options: readonly string[]; placeholder?: string; errors?: string[] }) {
  const id = `f-${name}`;
  return (
    <div className="grid content-start gap-1.5 text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${id}-error` : undefined}
        className={cx("h-10 rounded-md border bg-white px-3 font-normal", errors?.length ? "border-rust-600" : "border-ink-200")}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {errors?.[0] && (
        <p id={`${id}-error`} className="font-normal text-rust-700">
          {errors[0]}
        </p>
      )}
    </div>
  );
}

const initial: FormState = {};

export function ListingForm({ listingId, draft }: { listingId?: string; draft: ListingDraft }) {
  const [state, action, pending] = useActionState(saveListingAction, initial);
  const router = useRouter();
  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.replace(state.redirectTo);
      router.refresh();
    }
  }, [state, router]);
  const e = state.fieldErrors ?? {};
  const val = (k: keyof ListingDraft) => state.values?.[k] ?? (k === "refinanceLtv" ? String(Math.round(draft.refinanceLtv * 100)) : draft[k] === 0 ? "" : String(draft[k]));
  const money = (label: string, name: keyof ListingDraft, hint?: string) => <Field label={label} name={name} inputMode="numeric" defaultValue={val(name)} errors={e[name]} hint={hint} />;
  return (
    // The key makes the boxes pick up what was typed when the server sends the form back.
    <form action={action} noValidate className="grid gap-8" aria-label="Development listing" key={JSON.stringify(state.values ?? {})}>
      <input type="hidden" name="listingId" value={state.values?.listingId || listingId || ""} />
      <FormMessage ok={state.ok} message={state.message} />
      <fieldset className="grid gap-4">
        <legend className="mb-3 text-lg font-semibold">The project</legend>
        <Field label="Title" name="title" defaultValue={val("title")} errors={e.title} hint="For example: Six-bed HMO conversion, Long Eaton. Leave out street names." />
        <Field label="Short description" name="summary" as="textarea" defaultValue={val("summary")} errors={e.summary} hint="Leave out rates, returns, guarantees and anyone's personal details. Terms are agreed privately." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Strategy" name="strategy" value={val("strategy")} options={STRATEGIES} placeholder="Choose one" errors={e.strategy} />
          <Select label="Property type" name="propertyType" value={val("propertyType")} options={PROPERTY_TYPES} placeholder="Choose one" errors={e.propertyType} />
          <Select label="Stage" name="stage" value={val("stage")} options={STAGES} />
          <Select label="Region" name="region" value={val("region")} options={REGIONS} placeholder="Choose one" errors={e.region} />
          <Field label="Town" name="town" defaultValue={val("town")} errors={e.town} />
        </div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Costs and value</legend>
        {money("Purchase price (£)", "purchasePrice")}
        {money("Works budget (£)", "refurbBudget")}
        {money("Fees, finance and contingency (£)", "otherCosts")}
        {money("Expected finished value (£)", "gdv")}
        {money("Your own money in the project (£)", "operatorContribution")}
        {money("Existing borrowing on the property (£)", "existingBorrowing")}
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">What you are looking for</legend>
        <p className="text-sm text-ink-700 sm:col-span-2">Funding sought is worked out for you: total costs, less your own money and existing borrowing.</p>
        {money("Smallest loan considered (£)", "minimumParticipation")}
        <Field label="Loan length (months)" name="durationMonths" inputMode="numeric" defaultValue={val("durationMonths")} errors={e.durationMonths} />
        <Select label="Security offered" name="security" value={val("security")} options={SECURITY} />
        <Select label="How investors are repaid" name="exitRoute" value={val("exitRoute")} options={["Refinance", "Sale"]} />
        <Field label="Refinance loan to value (%)" name="refinanceLtv" inputMode="numeric" defaultValue={val("refinanceLtv")} errors={e.refinanceLtv} hint="Only used if investors are repaid by a refinance." />
      </fieldset>
      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <Button type="submit" name="intent" value="submit" disabled={pending}>
          {pending ? "Saving…" : "Save and send for checks"}
        </Button>
        <Button type="submit" name="intent" value="save" variant="secondary" disabled={pending}>
          Save draft
        </Button>
      </div>
    </form>
  );
}
