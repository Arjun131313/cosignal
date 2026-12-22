"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { CAPITAL_BANDS, INVESTOR_CATEGORIES, RISK_QUESTIONS } from "@/lib/onboarding";
import { EXPERIENCE } from "@/lib/questionnaire";
import { Button, Card, Field, FormMessage, SectionTitle, Select, buttonClass, cx } from "@/components/ui";
import { saveQuestionsAction, type QuestionsState } from "./actions";

const initial: QuestionsState = {};

export function QuestionsForm({ saved }: { saved: Record<string, string> }) {
  const [state, action, pending] = useActionState(saveQuestionsAction, initial);
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.message) message.current?.focus();
  }, [state]);
  const e = state.fieldErrors ?? {};
  const val = (k: string) => state.values?.[k] ?? saved[k] ?? "";
  return (
    <form
      action={action}
      noValidate
      aria-label="About you as an investor"
      className="grid gap-5"
      // Keeps what was chosen on the page: a plain form action would clear it.
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        if (!pending) startTransition(() => action(data));
      }}
    >
      <Card>
        <SectionTitle>About you</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Country you live in" name="country" autoComplete="country-name" defaultValue={val("country")} errors={e.country} />
          <Select label="Have you lent to a property operator before?" name="experience" value={val("experience")} options={EXPERIENCE} placeholder="Choose one" errors={e.experience} />
          <Select
            label="What kind of investor are you?"
            name="category"
            value={val("category")}
            options={INVESTOR_CATEGORIES}
            placeholder="Choose one"
            errors={e.category}
            hint="Your own view. We do not check it, and it does not change what you can do here today."
          />
          <Select label="How much might you lend in total?" name="capitalBand" value={val("capitalBand")} options={CAPITAL_BANDS} placeholder="Choose one" errors={e.capitalBand} hint="A rough range. It commits you to nothing." />
        </div>
      </Card>
      <Card>
        <SectionTitle>The main risks</SectionTitle>
        <p className="mb-5 text-sm text-ink-700">{RISK_QUESTIONS.length} quick questions with no score. If an answer is not right we say why, and you can change it.</p>
        <div className="grid gap-6">
          {RISK_QUESTIONS.map((q, n) => {
            const name = `risk-${q.key}`;
            const wrong = state.wrong?.includes(q.key);
            const missing = e[name]?.[0];
            const noteId = `${name}-note`;
            return (
              <fieldset key={q.key} aria-describedby={wrong || missing ? noteId : undefined} className={cx("min-w-0 border-l-2 pl-4", wrong || missing ? "border-rust-600" : "border-line")}>
                <legend className="float-left mb-2 w-full font-medium text-ink-900">
                  {n + 1}. {q.q}
                </legend>
                <div className="clear-both grid gap-2">
                  {q.options.map((o, i) => (
                    <label key={o} className="flex items-start gap-2.5 text-sm">
                      <input type="radio" name={name} value={i} defaultChecked={val(name) === String(i)} className="mt-0.5 h-4 w-4 shrink-0 accent-ink-900" />
                      {o}
                    </label>
                  ))}
                </div>
                {(wrong || missing) && (
                  <p id={noteId} className="mt-2 text-sm text-rust-700">
                    {wrong ? `Not quite. ${q.why}` : missing}
                  </p>
                )}
              </fieldset>
            );
          })}
        </div>
      </Card>
      <div ref={message} tabIndex={-1} className="outline-none">
        <FormMessage ok={state.ok} message={state.message} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save my answers"}
        </Button>
        {state.ok && (
          <Link href="/app/start" className={buttonClass("secondary")}>
            Back to getting started
          </Link>
        )}
      </div>
    </form>
  );
}
