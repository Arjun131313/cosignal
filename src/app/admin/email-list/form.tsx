"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { removeFromListAction } from "./actions";

const initial: FormState = {};

export function RemoveForm() {
  const [state, action, pending] = useActionState(removeFromListAction, initial);
  return (
    <form action={action} noValidate aria-label="Remove an address" className="grid gap-4">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Email address" name="email" type="email" autoComplete="off" defaultValue={state.values?.email} errors={state.fieldErrors?.email} />
      <div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Removing…" : "Remove from the list"}
        </Button>
      </div>
    </form>
  );
}
