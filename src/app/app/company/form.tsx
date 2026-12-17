"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { checkCompanyAction } from "./actions";

const initial: FormState = {};

export function CompanyCheckForm({ fixtureMode }: { fixtureMode: boolean }) {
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
        hint={fixtureMode ? "Test mode: try ZZ000001, ZZ000002, ZZ000003 or ZZ000004 (all fictional)." : "8 characters, as shown on Companies House."}
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Checking…" : "Check company"}
      </Button>
    </form>
  );
}
