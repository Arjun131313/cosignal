"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { requestInvitationAction } from "./actions";

const initial: FormState = {};

export function RequestInvitationForm() {
  const [state, action, pending] = useActionState(requestInvitationAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate aria-label="Apply for early access" className="grid gap-4" key={JSON.stringify(state.values ?? {})}>
      <FormMessage ok={false} message={state.message} />
      <Field label="Your email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <fieldset className="grid gap-2 text-sm" aria-describedby={e.side?.length ? "side-error" : undefined}>
        <legend className="mb-1 font-semibold">I am</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="side" value="operator" defaultChecked={state.values?.side === "operator"} /> A property operator or developer who borrows privately
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="side" value="investor" defaultChecked={state.values?.side === "investor"} /> A private investor who lends to property projects
        </label>
        {e.side?.length ? (
          <p id="side-error" className="text-rust-700">
            {e.side[0]}
          </p>
        ) : null}
      </fieldset>
      <Field label="Your name (optional)" name="name" autoComplete="name" defaultValue={state.values?.name} errors={e.name} />
      <Field label="What would you use it for? (optional)" name="about" as="textarea" rows={3} defaultValue={state.values?.about} errors={e.about} hint="For example, how many private loans you have running. Please leave out names, bank details and passwords." />
      <div className="hidden" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="text-xs text-ink-600">
        Only our staff read this, and we use your email address only for this application, never for news. We delete it after 7 days if you do not confirm your address, when you withdraw, when you join, if we say no, or after 6 months.
      </p>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Apply"}
        </Button>
      </div>
    </form>
  );
}
