"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";
import { CONSENT_WORDING, type ListSide } from "@/lib/email-list";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, buttonClass, cx } from "@/components/ui";
import { joinEmailListAction } from "./actions";

const initial: FormState = {};

const SIDES = [
  { value: "lender", label: "An investor" },
  { value: "operator", label: "A property operator" },
] as const;

/** `choose` asks which side they are on inside the form, with `side` already picked if we know it. */
export function EmailListForm({ side, choose = false, demo }: { side?: ListSide; choose?: boolean; demo: string }) {
  const id = useId();
  const [state, action, pending] = useActionState(joinEmailListAction, initial);
  const done = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state.ok) done.current?.focus();
  }, [state.ok]);
  if (state.ok) {
    return (
      <div>
        <h2 ref={done} tabIndex={-1} className="font-display text-2xl text-ink-900 outline-none">
          You are on the list{state.values?.side === "lender" ? " as an investor" : state.values?.side === "operator" ? " as a property operator" : ""}
        </h2>
        <p className="mt-2 text-ink-600">We will email you when we open. If you are new to the list, a welcome email is on its way, with a link to leave whenever you like. If it has not come by tomorrow, join again.</p>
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
      {choose ? (
        <fieldset aria-describedby={e.side?.length ? `${id}-side` : undefined}>
          <legend className="text-sm font-semibold">Join as</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {SIDES.map((s) => (
              <label
                key={s.value}
                className={cx(
                  "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border bg-white px-3.5 py-2 font-semibold leading-tight text-ink-900 transition-colors hover:border-ink-400 has-checked:border-teal-600 has-checked:bg-teal-50 has-checked:ring-1 has-checked:ring-teal-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600",
                  e.side?.length ? "border-rust-600" : "border-ink-300",
                )}
              >
                <input type="radio" name="side" value={s.value} defaultChecked={(state.values?.side || side) === s.value} className="size-4 shrink-0 accent-teal-600 outline-none" />
                {s.label}
              </label>
            ))}
          </div>
          {e.side?.length ? (
            <p id={`${id}-side`} className="mt-1.5 text-sm text-rust-700">
              {e.side[0]}
            </p>
          ) : null}
        </fieldset>
      ) : (
        <input type="hidden" name="side" value={side} />
      )}
      <Field id={`${id}-email`} label="Your email" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <div className="grid gap-1">
        <label className="flex items-start gap-2.5 text-sm text-ink-700">
          <input type="checkbox" name="consent" defaultChecked={state.values?.consent === "on"} className="mt-0.5 h-4 w-4 shrink-0" aria-invalid={e.consent?.length ? true : undefined} aria-describedby={e.consent?.length ? `${id}-consent` : undefined} />
          {CONSENT_WORDING}
        </label>
        {e.consent?.length ? (
          <p id={`${id}-consent`} className="text-sm text-rust-700">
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
