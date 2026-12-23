"use client";

import { useActionState, useState } from "react";
import { BUSINESS_TYPES } from "@/lib/business";
import type { BusinessType, OperatorBusinessRow } from "@/lib/database.types";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { checkCompanyAction, saveBusinessAction } from "./actions";

const initial: FormState = {};

function CompanyCheckForm({ fixtureMode }: { fixtureMode: boolean }) {
  const [state, action, pending] = useActionState(checkCompanyAction, initial);
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Check a company">
      <FormMessage ok={state.ok} message={state.message} />
      <Field
        label="Company number"
        name="companyNumber"
        autoComplete="off"
        defaultValue={state.values?.companyNumber}
        errors={state.fieldErrors?.companyNumber}
        hint={fixtureMode ? "Test mode: try ZZ000001, ZZ000002, ZZ000003, ZZ000004 or ZZ000005 (all fictional)." : "8 characters, as shown on Companies House. An LLP has one too, starting OC, SO or NC."}
      />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Checking…" : "Check company"}
      </Button>
    </form>
  );
}

/** Pick the kind of business first; only a company or LLP has a public record to read. */
export function BusinessPanel({ fixtureMode, saved }: { fixtureMode: boolean; saved: OperatorBusinessRow | null }) {
  const [type, setType] = useState<BusinessType>(saved?.business_type ?? "limited_company");
  const same = saved?.business_type === type ? saved : null;
  return (
    <div className="grid gap-6">
      <fieldset>
        <legend className="text-sm font-semibold">What kind of business do you run?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {BUSINESS_TYPES.map((b) => (
            <label key={b.key} className="flex items-start gap-2.5 rounded-lg border border-line p-3 text-sm has-checked:border-ink-900 has-checked:bg-paper">
              <input type="radio" name="businessType" value={b.key} checked={type === b.key} onChange={() => setType(b.key)} className="mt-0.5 h-4 w-4 accent-ink-900" />
              <span>
                <span className="block font-semibold">{b.label}</span>
                <span className="block text-ink-600">{b.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {type === "limited_company" ? (
        <CompanyCheckForm fixtureMode={fixtureMode} />
      ) : (
        // The key gives each kind of business its own empty boxes.
        <ActionForm key={type} action={saveBusinessAction} label="Your business details" className="gap-4" keepValues>
          <input type="hidden" name="type" value={type} />
          <Field label="Trading name" name="tradingName" autoComplete="organization" defaultValue={same?.trading_name} hint="Members see this. It can be your own name." />
          <Field label="Business address" name="address" as="textarea" rows={3} defaultValue={same?.address} hint="Only you and our staff see this, so it is fine if it is your home." />
          <Field label="Trading since (year)" name="tradingSince" inputMode="numeric" defaultValue={same?.trading_since?.toString()} hint="Members see this." />
          <p className="text-sm text-ink-600">Your profile will say that there is no Companies House record to check, and that these details come from you.</p>
          <div>
            <Button type="submit">Save business details</Button>
          </div>
        </ActionForm>
      )}
    </div>
  );
}
