"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { HumanCheck } from "@/components/human-check";
import { closeAccountAction } from "./actions";

const initial: FormState = {};

export function CloseAccountForm() {
  const [state, action, pending] = useActionState(closeAccountAction, initial);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid max-w-md gap-4" aria-label="Close your account">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Your password" name="password" type="password" autoComplete="current-password" errors={e.password} />
      <div className="text-sm">
        <label className="flex items-start gap-2">
          <input type="checkbox" name="understood" className="mt-1 h-4 w-4 accent-ink-900" aria-invalid={e.understood ? true : undefined} aria-describedby={e.understood ? "understood-error" : undefined} />
          <span>I understand this cannot be undone, and that loan records I share with someone else are kept.</span>
        </label>
        {e.understood && (
          <p id="understood-error" className="mt-1 text-rust-700">
            {e.understood[0]}
          </p>
        )}
      </div>
      <HumanCheck attempt={state} />
      <div>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Closing…" : "Close my account"}
        </Button>
      </div>
    </form>
  );
}
