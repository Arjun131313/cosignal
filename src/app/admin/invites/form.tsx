"use client";

import { useActionState } from "react";
import { MEMBER_ROLES, ROLE_LABELS } from "@/lib/roles";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { createInviteAction } from "./actions";

const initial: FormState = {};

/** `emails` is whether the site is sending emails yet. */
export function InviteForm({ emails }: { emails: boolean }) {
  const [state, action, pending] = useActionState(createInviteAction, initial);
  return (
    <div className="grid gap-4">
      {state.betaCode && (
        <div role="status" className="grid gap-2 rounded-md border border-line bg-paper p-4 text-sm">
          <p>{state.values?.sentTo ? (emails ? `We are emailing an invitation to ${state.values.sentTo}. If it does not arrive, send this code yourself.` : `Emails are off, so send this code to ${state.values.sentTo} yourself. Only that address can use it.`) : "Send this code yourself."} We show it once and it lasts 14 days.</p>
          <p className="font-mono text-2xl tracking-widest text-ink-900" data-testid="beta-code">
            {state.betaCode}
          </p>
        </div>
      )}
      <form action={action} noValidate className="grid gap-4" aria-label="New invitation" key={state.betaCode}>
        <FormMessage ok={state.ok} message={state.message} />
        <Field label="Label" name="label" defaultValue={state.values?.label} errors={state.fieldErrors?.label} hint="So you can tell invitations apart, for example Operator 3. Avoid full names." />
        <Field label="Their email address (optional)" name="email" type="email" autoComplete="off" defaultValue={state.values?.email} errors={state.fieldErrors?.email} hint="Then only that address can use the invitation. We delete it once it is used, withdrawn or replaced." />
        <div className="grid gap-1.5 text-sm font-semibold">
          <label htmlFor="f-side">Role</label>
          <select id="f-side" name="side" defaultValue={state.values?.side || "operator"} className="control">
            {MEMBER_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Making…" : "Make an invitation"}
          </Button>
        </div>
      </form>
    </div>
  );
}
