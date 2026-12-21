"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { joinDiscoveryWaitlistAction } from "./actions";
import { PILOT_LIST_OPEN, WAITLIST_CONSENT_VERSION } from "./consent";

const initial: FormState = {};

export function DiscoveryWaitlistForm() {
  return PILOT_LIST_OPEN ? <OpenForm /> : <p className="text-sm text-ink-700">The pilot list is paused, so we are not adding email addresses to it. We plan to open it once our privacy notice is published.</p>;
}

function OpenForm() {
  const [state, action, pending] = useActionState(joinDiscoveryWaitlistAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  const e = state.fieldErrors ?? {};
  const side = state.values?.side;
  return (
    <form action={action} noValidate className="relative grid gap-4" aria-label="Join the founding pilot">
      <FormMessage ok={state.ok} message={state.message} />
      <input type="hidden" name="consentVersion" value={WAITLIST_CONSENT_VERSION} />
      {/* Left empty by people; filled in by bots. Hidden from screen readers and keyboards. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <fieldset className="grid gap-2 text-sm" aria-describedby={e.side?.length ? "side-error" : undefined}>
        <legend className="mb-1 font-semibold">I am</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="side" value="operator" defaultChecked={side === "operator"} /> A property operator looking for private finance
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="side" value="lender" defaultChecked={side === "lender"} /> A private lender looking for operators
        </label>
        {e.side?.length ? (
          <p id="side-error" className="text-rust-700">
            {e.side[0]}
          </p>
        ) : null}
      </fieldset>
      <div className="grid gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" className="mt-1" aria-invalid={e.consent?.length ? true : undefined} aria-describedby={e.consent?.length ? "consent-error" : undefined} />
          <span>
            {BRAND} may email me once if finding lenders and operators opens, asking me to confirm I still want to hear. Keep only my email
            address and which side I am on. If I do not confirm, my details are deleted. I can ask for them to be deleted at any time.
          </span>
        </label>
        {e.consent?.length ? (
          <p id="consent-error" className="text-sm text-rust-700">
            {e.consent[0]}
          </p>
        ) : null}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding you…" : "Keep me posted"}
      </Button>
    </form>
  );
}
