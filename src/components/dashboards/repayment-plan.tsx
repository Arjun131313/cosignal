"use client";

import { useState } from "react";
import { ExplainButton } from "@/components/explain-button";
import { Tag } from "@/components/market/primitives";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { CONCENTRATED, PREP_TASKS, prepProblem, repaymentDays, type PrepAnswer, type PrepKey, type RepaymentDay } from "@/lib/follow-up";
import { setFollowUp, useFollowUp } from "./follow-up-store";

const DAYS = repaymentDays();
const OWED = DAYS.reduce((s, d) => s + d.total, 0);

/** What the operator owes by date, and what has to happen before each one. */
export function RepaymentPlan() {
  const heavy = DAYS.find((d) => d.share >= CONCENTRATED);
  return (
    <div data-testid="repayment-plan">
      {heavy && (
        <p className="border-l-2 border-amber-600 pl-4 text-ink-900">
          <strong className="font-semibold">
            {formatPounds(heavy.total)} of {formatPounds(OWED)} falls due on {formatDate(heavy.due)}.
          </strong>{" "}
          That is {Math.round(heavy.share * 100)}% of everything you owe, to {heavy.loans.length} investors, in {heavy.daysLeft} days.
        </p>
      )}
      <ol className="mt-5 divide-y divide-line border-y border-line">
        {DAYS.map((d, n) => (
          <Day key={d.due} d={d} first={n === 0} />
        ))}
      </ol>
      <p className="mt-3 text-sm text-ink-600">Capital only: we never hold the interest you agreed. Reminder dates show here. We do not send emails yet.</p>
    </div>
  );
}

function Day({ d, first }: { d: RepaymentDay; first: boolean }) {
  const prep = useFollowUp().prep[d.due] ?? {};
  const done = PREP_TASKS.filter((t) => prep[t.key]?.done).length;
  const next = d.reminders[0];
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="font-semibold text-ink-900">{formatDate(d.due)}</h3>
        <p className="num font-semibold text-ink-900">{formatPounds(d.total)}</p>
      </div>
      <ul className="mt-1 text-sm text-ink-700">
        {d.loans.map((l) => (
          <li key={l.ref} className="flex justify-between gap-4">
            <span>
              {l.investor}, {l.project}
            </span>
            <span className="num shrink-0">{formatPounds(l.capital)}</span>
          </li>
        ))}
      </ul>
      {next && (
        <p className="mt-2 text-sm text-ink-600">
          Next reminder {formatDate(next.on)}, {next.days} days before.
        </p>
      )}
      <details className="fold mt-2" open={first}>
        <summary>
          Getting ready: {done} of {PREP_TASKS.length} done
        </summary>
        <ul className="mt-2 divide-y divide-line">
          {PREP_TASKS.map((t) => (
            <Task key={t.key} due={d.due} task={t} saved={prep[t.key]} />
          ))}
        </ul>
        {d.reminders.length > 0 && <p className="mt-2 text-sm text-ink-600">Reminders: {d.reminders.map((r) => `${r.days} days (${formatDate(r.on)})`).join(", ")}.</p>}
      </details>
    </li>
  );
}

function Task({ due, task, saved }: { due: string; task: { key: PrepKey; label: string; hint: string }; saved?: PrepAnswer }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(saved?.who ?? "");
  const [note, setNote] = useState(saved?.note ?? "");
  const id = `${due}-${task.key}`;
  const save = (done: boolean) => {
    setFollowUp((s) => ({ ...s, prep: { ...s.prep, [due]: { ...s.prep[due], [task.key]: { who: who.trim(), note: note.trim(), done } } } }));
    setOpen(false);
  };
  return (
    <li className="py-3 text-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium text-ink-900">{task.label}</p>
          <p className="text-ink-600">{saved?.who || saved?.note ? [saved.who, saved.note].filter(Boolean).join(": ") : task.hint}</p>
        </div>
        <span className="flex shrink-0 items-center gap-3">
          {saved?.done && <Tag>Done</Tag>}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              setWho(saved?.who ?? "");
              setNote(saved?.note ?? "");
              setOpen(!open);
            }}
            className="min-h-9 font-medium text-ink-900 underline underline-offset-2"
          >
            {open ? "Close" : "Change"}
            <span className="sr-only"> {task.label.toLowerCase()}</span>
          </button>
        </span>
      </div>
      {open && (
        <div className="mt-2 grid max-w-xl gap-3">
          <div>
            <label htmlFor={`who-${id}`} className="block font-medium text-ink-900">
              Who is responsible
            </label>
            <input id={`who-${id}`} className="control mt-1" maxLength={60} value={who} onChange={(e) => setWho(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`note-${id}`} className="block font-medium text-ink-900">
              Note
            </label>
            <textarea id={`note-${id}`} rows={2} maxLength={300} className="control mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className={cx("flex flex-wrap items-start gap-3")}>
            <ExplainButton missing={prepProblem(task.key, { who, note, done: true })} onClick={() => save(true)}>
              Mark as done
            </ExplainButton>
            <ExplainButton variant="secondary" missing={null} onClick={() => save(false)}>
              {saved?.done ? "Mark as not done" : "Save for later"}
            </ExplainButton>
          </div>
        </div>
      )}
    </li>
  );
}
