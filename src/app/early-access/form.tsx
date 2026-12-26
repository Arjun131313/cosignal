"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { CONSENT_WORDING, type ListSide } from "@/lib/email-list";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, buttonClass } from "@/components/ui";
import { joinEmailListAction } from "./actions";

const initial: FormState = {};

export function EmailListForm({ side, demo }: { side: ListSide; demo: string }) {
  const [state, action, pending] = useActionState(joinEmailListAction, initial);
  const done = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state.ok) done.current?.focus();
  }, [state.ok]);
  if (state.ok) {
    return (
      <div>
        <h2 ref={done} tabIndex={-1} className="font-display text-2xl text-ink-900 outline-none">
          Check your email
        </h2>
        <p className="mt-2 text-ink-600">We have sent you a link to confirm the address is yours. You are on the list once you press Confirm there. Until then, try the site with example people.</p>
        <Link href={demo} className={buttonClass("primary", "lg", "mt-5")}>
          Try the demo
        </Link>
      </div>
    );
  }
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate aria-label="Join the email list" className={"grid gap-4 [&_input[type=email]]:h-12"} key={JSON.stringify(state.values ?? {})}>
      <FormMessage ok={false} message={state.message} />
      <input type="hidden" name="side" value={side} />
      <Field label="Your email" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <div className="grid gap-1">
        <label className="flex items-start gap-2.5 text-sm text-ink-700">
          <input type="checkbox" name="consent" defaultChecked={state.values?.consent === "on"} className="mt-0.5 h-4 w-4 shrink-0" aria-invalid={e.consent?.length ? true : undefined} aria-describedby={e.consent?.length ? "consent-error" : undefined} />
          {CONSENT_WORDING}
        </label>
        {e.consent?.length ? (
          <p id="consent-error" className="text-sm text-rust-700">
            {e.consent[0]}
          </p>
        ) : null}
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Adding you…" : "Join the email list"}
      </Button>
    </form>
  );
}
