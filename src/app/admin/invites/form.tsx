"use client";

import { useActionState } from "react";
import { MEMBER_ROLES, ROLE_LABELS } from "@/lib/roles";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { createInviteAction } from "./actions";

const initial: FormState = {};

export function InviteForm() {
  const [state, action, pending] = useActionState(createInviteAction, initial);
  return (
    <div className="grid gap-4">
      {state.betaCode && (
        <div role="status" className="grid gap-2 rounded-md border border-line bg-paper p-4 text-sm">
          <p>Send this code yourself. We show it once and it lasts 14 days.</p>
          <p className="font-mono text-2xl tracking-widest text-ink-900" data-testid="beta-code">
            {state.betaCode}
          </p>
        </div>
      )}
      <form action={action} noValidate className="grid gap-4" aria-label="New invitation" key={state.betaCode}>
        <FormMessage ok={state.ok} message={state.message} />
        <Field label="Label" name="label" defaultValue={state.values?.label} errors={state.fieldErrors?.label} hint="So you can tell invitations apart, for example Operator 3. Avoid full names." />
        <div className="grid gap-1.5 text-sm font-semibold">
          <label htmlFor="f-side">Role</label>
          <select id="f-side" name="side" defaultValue={state.values?.side || "operator"} className="h-10 rounded-md border border-ink-200 bg-white px-3 font-normal">
            {MEMBER_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Making…" : "Make a code"}
          </Button>
        </div>
      </form>
    </div>
  );
}
