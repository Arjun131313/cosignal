"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DEMO_PREFERENCES,
  INVESTOR_LOANS,
  REGIONS,
  SECURITY,
  STRATEGIES,
  STRENGTHS,
  describePreferences,
  matchesFor,
  matchesHref,
  preferencesProblem,
  whyShown,
  type Preferences,
  type Strength,
} from "@/lib/marketplace";
import { DevelopmentCard } from "@/components/market/cards";
import { Panel } from "@/components/market/dashboard";
import { buttonClass } from "@/components/ui";
import { savePreferences, usePreferences } from "./preferences-store";

const LINK = "text-sm font-semibold text-brick-600 hover:underline";

/** The live text of what the investor asked for, wherever it is quoted. */
export function PreferencesText() {
  return <>{describePreferences(usePreferences())}</>;
}

export function MatchesPanel() {
  const p = usePreferences();
  const matches = matchesFor(p);
  const [editing, setEditing] = useState(false);
  return (
    <Panel
      id="discover"
      title="Developments that match"
      sub={`${describePreferences(p)} This compares facts with what you asked for. It is not a recommendation.`}
      action={
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" aria-expanded={editing} onClick={() => setEditing((x) => !x)} className={LINK}>
            {editing ? "Close" : "Change what you want"}
          </button>
          <Link href="/marketplace/saved" className={LINK}>
            Saved
          </Link>
          {matches.length > 0 && (
            <Link href={matchesHref(p)} className={LINK}>
              See {matches.length === 1 ? "it" : `all ${matches.length}`} in the marketplace
            </Link>
          )}
        </span>
      }
    >
      {editing && <Editor start={p} onDone={() => setEditing(false)} />}
      {matches.length === 0 ? (
        <p className="border-y border-line py-5 text-ink-800">
          Nothing open meets every must-have. We have not loosened any of them. Making one &ldquo;Preferred&rdquo; shows near misses, each with what it does not meet.
        </p>
      ) : (
        <ul className="grid items-start gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {matches.map((m) => (
            <li key={m.development.slug} className="flex flex-col gap-2" data-testid={`match-${m.kind}`}>
              <div>
                <DevelopmentCard d={m.development} />
              </div>
              <p className="text-sm text-ink-700">
                {whyShown(m)}
                {INVESTOR_LOANS.some((l) => l.developmentSlug === m.development.slug) && " You already have a loan on it."}
              </p>
              {m.unmet.map((u) => (
                <p key={u} className="text-sm text-amber-700">
                  Not a full match. {u}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Editor({ start, onDone }: { start: Preferences; onDone: () => void }) {
  const [p, setP] = useState(start);
  const [problem, setProblem] = useState<string | null>(null);
  const set = <K extends keyof Preferences>(k: K, v: Partial<Preferences[K]>) => setP((x) => ({ ...x, [k]: { ...x[k], ...v } }));
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <form
      noValidate
      className="mb-8 border-b border-line pb-6"
      onSubmit={(e) => {
        e.preventDefault();
        const bad = preferencesProblem(p);
        setProblem(bad);
        if (bad) return;
        savePreferences(p);
        onDone();
      }}
    >
      <p className="mb-2 max-w-[70ch] text-sm text-ink-700">A must-have is never shown without it. A preferred one is shown with the gap spelled out. A flexible one is not looked at.</p>
      <div className="divide-y divide-line border-y border-line">
        <Line label="Location" value={p.regions.strength} onStrength={(strength) => set("regions", { strength })}>
          <Ticks options={REGIONS} on={p.regions.values} toggle={(v) => set("regions", { values: flip(p.regions.values, v) })} />
        </Line>
        <Line label="Loan to one project" value={p.amount.strength} onStrength={(strength) => set("amount", { strength })}>
          <Num label="Amount in pounds" value={p.amount.value} step={1000} onChange={(value) => set("amount", { value })} />
        </Line>
        <Line label="Length" value={p.duration.strength} onStrength={(strength) => set("duration", { strength })}>
          <div className="flex gap-4">
            <Num label="Shortest, in months" value={p.duration.min} step={1} onChange={(min) => set("duration", { min })} />
            <Num label="Longest, in months" value={p.duration.max} step={1} onChange={(max) => set("duration", { max })} />
          </div>
        </Line>
        <Line label="Strategy" value={p.strategies.strength} onStrength={(strength) => set("strategies", { strength })}>
          <Ticks options={STRATEGIES} on={p.strategies.values} toggle={(v) => set("strategies", { values: flip(p.strategies.values, v) })} />
        </Line>
        <Line label="Borrowing" value={p.leverage.strength} onStrength={(strength) => set("leverage", { strength })}>
          <Num label="Most, as a percentage of the finished value" value={p.leverage.value} step={5} onChange={(value) => set("leverage", { value })} />
        </Line>
        <Line label="Security" value={p.security.strength} onStrength={(strength) => set("security", { strength })}>
          <Ticks options={SECURITY} on={p.security.values} toggle={(v) => set("security", { values: flip(p.security.values, v) })} />
        </Line>
        <Line label="Operator experience" value={p.experience.strength} onStrength={(strength) => set("experience", { strength })}>
          <Num label="Fewest developments completed" value={p.experience.value} step={1} onChange={(value) => set("experience", { value })} />
        </Line>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-sm font-medium text-rust-700">
          {problem}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className={buttonClass("primary")}>
          Save and show matches
        </button>
        <button
          type="button"
          onClick={() => {
            savePreferences(null);
            setP(DEMO_PREFERENCES);
            onDone();
          }}
          className="min-h-10 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900"
        >
          Go back to Sam&rsquo;s own
        </button>
        <span className="text-sm text-ink-600">Kept in this browser only.</span>
      </div>
    </form>
  );
}

function Line({ label, value, onStrength, children }: { label: string; value: Strength; onStrength: (s: Strength) => void; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[10rem_minmax(0,1fr)_9rem]">
      <legend className="sr-only">{label}</legend>
      <p aria-hidden="true" className="text-sm font-medium text-ink-900">
        {label}
      </p>
      <div className={value === "flexible" ? "max-sm:hidden sm:invisible" : undefined}>{children}</div>
      <label className="sm:col-start-3">
        <span className="sr-only">How much {label.toLowerCase()} matters</span>
        <select value={value} onChange={(e) => onStrength(e.target.value as Strength)} className="control">
          {(Object.keys(STRENGTHS) as Strength[]).map((k) => (
            <option key={k} value={k}>
              {STRENGTHS[k]}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}

function Ticks<T extends string>({ options, on, toggle }: { options: readonly T[]; on: T[]; toggle: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      {options.map((o) => (
        <label key={o} className="flex min-h-8 items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" checked={on.includes(o)} onChange={() => toggle(o)} className="accent-[var(--color-ink-900)]" />
          {o}
        </label>
      ))}
    </div>
  );
}

function Num({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  return (
    <label className="block text-sm text-ink-700">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          onChange(Number.isFinite(n) && n >= 0 ? n : 0);
        }}
        className="control mt-1 block max-w-40"
      />
    </label>
  );
}
