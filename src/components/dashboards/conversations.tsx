"use client";

import { useState } from "react";
import { ExplainButton } from "@/components/explain-button";
import { formatDate } from "@/lib/format";
import { DEMO_AS_AT, NO_EDITS, STAGES, contacts, moveStage, noteProblem, type Contact, type ContactEdit, type Stage } from "@/lib/follow-up";
import { setFollowUp, useFollowUp } from "./follow-up-store";

/** The operator's own list of investor conversations. Labels only, and private to the operator. */
export function Conversations() {
  const s = useFollowUp();
  const [only, setOnly] = useState<Stage | "">("");
  const all = contacts(s.contacts);
  const due = (c: Contact) => !!c.edit.remindOn && c.edit.remindOn <= DEMO_AS_AT;
  const shown = all.filter((c) => !only || c.stage === only).sort((a, b) => Number(due(b)) - Number(due(a)));
  return (
    <div data-testid="conversations">
      <div className="max-w-60 text-sm">
        <label htmlFor="who-at" className="block font-medium text-ink-900">
          Show
        </label>
        <select id="who-at" className="control mt-1" value={only} onChange={(e) => setOnly(e.target.value as Stage | "")}>
          <option value="">Everyone ({all.length})</option>
          {STAGES.map((x) => (
            <option key={x} value={x}>
              {x} ({all.filter((c) => c.stage === x).length})
            </option>
          ))}
        </select>
      </div>
      {shown.length === 0 && <p className="mt-4 border-y border-line py-4 text-sm text-ink-700">Nobody is at this stage.</p>}
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {shown.map((c) => (
          <Row key={c.ref} c={c} late={due(c)} />
        ))}
      </ul>
      <p className="mt-3 max-w-[70ch] text-sm text-ink-600">Only you see this list. Keep notes factual: the law lets an investor ask to see what you have written about them.</p>
    </div>
  );
}

function Row({ c, late }: { c: Contact; late: boolean }) {
  const [text, setText] = useState("");
  const edit = (f: (e: ContactEdit) => ContactEdit) => setFollowUp((s) => ({ ...s, contacts: { ...s.contacts, [c.ref]: f(s.contacts[c.ref] ?? NO_EDITS) } }));
  const { notes, moves, remindOn } = c.edit;
  const last = notes.at(-1);
  return (
    <li className="py-4 text-sm" data-testid={`contact-${c.ref.replace(/\s+/g, "-")}`}>
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-start">
        <div>
          <p className="font-medium text-ink-900">{c.name}</p>
          <p className="text-ink-600">
            {c.project}
            {c.lastHeard && `. Asked on ${formatDate(c.lastHeard)}`}
          </p>
          {remindOn && <p className={late ? "font-medium text-amber-700" : "text-ink-700"}>{late ? `Follow up now, set for ${formatDate(remindOn)}` : `Follow up on ${formatDate(remindOn)}`}</p>}
          {last && <p className="mt-1 text-ink-800">{last.text}</p>}
        </div>
        <label>
          <span className="sr-only">Stage for {c.name}</span>
          <select className="control" value={c.stage} onChange={(e) => edit((x) => moveStage(x, e.target.value as Stage, DEMO_AS_AT))}>
            {STAGES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <details className="fold mt-1">
        <summary>
          Notes and reminder<span className="sr-only"> for {c.name}</span>
        </summary>
        <div className="mt-2 grid max-w-xl gap-3">
          <div>
            <label htmlFor={`cn-${c.ref}`} className="block font-medium text-ink-900">
              Add a note
            </label>
            <textarea id={`cn-${c.ref}`} rows={2} className="control mb-2 mt-1" value={text} onChange={(e) => setText(e.target.value)} />
            <ExplainButton
              variant="secondary"
              missing={noteProblem(text)}
              onClick={() => {
                edit((x) => ({ ...x, notes: [...x.notes, { at: DEMO_AS_AT, text: text.trim() }] }));
                setText("");
              }}
            >
              Add the note
            </ExplainButton>
          </div>
          <div>
            <label htmlFor={`cr-${c.ref}`} className="block font-medium text-ink-900">
              Remind me on
            </label>
            <input id={`cr-${c.ref}`} type="date" className="control mt-1 max-w-48" value={remindOn ?? ""} onChange={(e) => edit((x) => ({ ...x, remindOn: e.target.value || undefined }))} />
          </div>
          {(notes.length > 0 || moves.length > 0) && (
            <ol className="space-y-1 text-ink-700" aria-label={`History with ${c.name}`}>
              {moves.map((m, n) => (
                <li key={`m${n}`}>
                  {formatDate(m.at)}: moved to {m.to.toLowerCase()}
                </li>
              ))}
              {notes.map((m, n) => (
                <li key={`n${n}`}>
                  {formatDate(m.at)}: {m.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      </details>
    </li>
  );
}
