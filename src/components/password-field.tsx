"use client";

import { useState } from "react";

const RULES: [string, (p: string) => boolean][] = [
  ["12 characters or more", (p) => p.length >= 12],
  ["a letter", (p) => /[a-z]/i.test(p)],
  ["a number", (p) => /[0-9]/.test(p)],
];

/** A new password, with a button to look at it and the rules ticked off as they are met. */
export function NewPasswordField({ label = "Password", name = "password", errors }: { label?: string; name?: string; errors?: string[] }) {
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState("");
  const id = `f-${name}`;
  return (
    <div className="grid content-start gap-1.5 text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
          className="control w-full pr-20"
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? `${id}-hint ${id}-error` : `${id}-hint`}
        />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-controls={id} className="absolute inset-y-0 right-0 min-w-16 px-3 text-sm font-semibold text-ink-700 underline underline-offset-2">
          {shown ? "Hide" : "Show"}
          <span className="sr-only"> what you typed</span>
        </button>
      </div>
      <p id={`${id}-hint`} className="text-xs font-normal text-ink-600">
        {RULES.map(([words, met], i) => (
          <span key={words}>
            {i ? ", " : "Needs "}
            <span className={met(value) ? "text-ink-500 line-through" : undefined}>{words}</span>
          </span>
        ))}
        . Three or four unrelated words work well.
      </p>
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm font-normal text-rust-700">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
