"use client";

import { useId, useState, useSyncExternalStore } from "react";
import type { DealParty } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { ANSWERS, MONEY_KINDS, MONEY_STATUS, answerMoney, answerProblem, answersFor, balance, moneyProblem, moneyStatus, needsNote, recordMoney, unsettled, type AnswerKind, type MoneyEntry, type MoneyKind, type MoneyStatus } from "@/lib/loan-money";
import { PARTY_LABELS } from "@/lib/milestones";
import { ExplainButton } from "./explain-button";
import { Tag } from "./market/primitives";
import { Button } from "./ui";

const TONE: Record<MoneyStatus, "good" | "warn" | "bad" | "plain"> = { confirmed: "good", disagreed: "bad", waiting: "warn", seen: "warn", evidence: "warn", withdrawn: "plain" };
const today = () => new Date().toISOString().slice(0, 10);

/** The page is built ahead of time, so the date is read only in the browser. */
const useToday = () => useSyncExternalStore(() => () => {}, today, () => "");

/** Further amounts and part repayments, with the four ways to answer one. */
export function LoanMoney({ lent, me, entries, funded, repaid, onChange }: { lent: number; me: DealParty; entries: MoneyEntry[]; /** Both sides confirmed the transfer. */ funded: boolean; /** Both sides confirmed the final repayment. */ repaid: boolean; onChange: (e: MoneyEntry[]) => void }) {
  const [kind, setKind] = useState<MoneyKind>("part");
  const [amount, setAmount] = useState("");
  const [on, setOn] = useState("");
  const id = useId();
  const now = useToday();
  const input = { kind, pounds: Number(amount.replace(/[£,\s]/g, "") || NaN), on };
  const problem = !funded ? "Both sides need to confirm “Funds sent independently” first." : moneyProblem(lent, entries, input, now);
  const waiting = unsettled(entries).length;

  return (
    <section aria-labelledby={`${id}-h`} data-testid="loan-money" className="border-t border-line px-5 py-5">
      <h3 id={`${id}-h`} className="font-semibold text-ink-900">
        Part repayments and further amounts
      </h3>
      <p className="mt-1 text-sm text-ink-900" role="status">
        {!funded ? "Nothing to show until both sides confirm the money was sent." : repaid ? "Both sides confirmed the capital was repaid." : `${formatPounds(balance(lent, entries))} of capital still owed.`}
        {funded && !repaid && waiting > 0 && ` ${waiting} ${waiting === 1 ? "entry is" : "entries are"} not counted yet, because both sides have not agreed.`}
      </p>
      <p className="mt-1 text-sm text-ink-600">Pay each other directly, as your agreement says, then record it here. We never hold or move money, and interest stays out of this record.</p>

      {entries.length > 0 && (
        <ol className="mt-4 border-b border-line" aria-label="Amounts recorded">
          {entries.map((e) => (
            <Entry key={e.id} e={e} me={me} lent={lent} entries={entries} onChange={onChange} />
          ))}
        </ol>
      )}

      {!repaid && (
        <details className="fold mt-3">
          <summary>Record an amount</summary>
          <div className="mt-3 grid gap-4 pb-2 sm:grid-cols-[1.5fr_1fr_1fr] sm:items-end">
            <div>
              <label htmlFor={`${id}-kind`} className="block text-sm font-medium text-ink-900">
                What happened
              </label>
              <select id={`${id}-kind`} className="control mt-1" value={kind} onChange={(e) => setKind(e.target.value as MoneyKind)}>
                {Object.entries(MONEY_KINDS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-amount`} className="block text-sm font-medium text-ink-900">
                Amount (£)
              </label>
              <input id={`${id}-amount`} inputMode="numeric" className="control mt-1" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-on`} className="block text-sm font-medium text-ink-900">
                Date paid
              </label>
              <input id={`${id}-on`} type="date" className="control mt-1" value={on} onChange={(e) => setOn(e.target.value)} />
            </div>
            <div className="sm:col-span-3">
              <ExplainButton
                variant="secondary"
                missing={problem}
                onClick={() => {
                  const next = recordMoney(lent, entries, input, me, today());
                  if (!next) return;
                  onChange(next);
                  setAmount("");
                }}
              >
                Record it as the {me}
              </ExplainButton>
            </div>
          </div>
        </details>
      )}
    </section>
  );
}

function Entry({ e, me, lent, entries, onChange }: { e: MoneyEntry; me: DealParty; lent: number; entries: MoneyEntry[]; onChange: (e: MoneyEntry[]) => void }) {
  const [asking, setAsking] = useState<AnswerKind | null>(null);
  const [note, setNote] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const id = useId();
  const status = moneyStatus(e);
  const options = answersFor(e, me);
  // Switching side can take away the answer that was being written.
  const open = asking && options.includes(asking) ? asking : null;
  const what = `${MONEY_KINDS[e.kind].toLowerCase()}, ${formatPounds(e.pounds)}`;

  function answer(kind: AnswerKind, text: string) {
    const problem = answerProblem(lent, entries, e.id, me, kind, text);
    setRefused(problem);
    const next = answerMoney(lent, entries, e.id, me, kind, text, today());
    if (!next) return;
    onChange(next);
    setAsking(null);
    setNote("");
  }

  return (
    <li className="border-t border-line py-3 text-sm" data-testid={`money-${e.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-medium text-ink-900">
          {MONEY_KINDS[e.kind]}: <span className="num">{formatPounds(e.pounds)}</span>
        </p>
        <Tag tone={TONE[status]}>{MONEY_STATUS[status]}</Tag>
      </div>
      <ol className="mt-1 space-y-0.5 text-ink-700">
        <li>
          {PARTY_LABELS[e.by]} recorded it on {formatDate(e.at)}, paid {formatDate(e.on)}.
        </li>
        {e.answers.map((a, n) => (
          <li key={n}>
            {formatDate(a.at)}: {PARTY_LABELS[a.by].toLowerCase()} {ANSWERS[a.kind].said}
            {a.note ? `: ${a.note.replace(/\.$/, "")}` : ""}.
          </li>
        ))}
      </ol>
      {options.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {options.map((k) => (
            <Button
              key={k}
              size="sm"
              variant={k === "confirm" ? "secondary" : "ghost"}
              aria-expanded={needsNote(k) ? open === k : undefined}
              aria-label={`${ANSWERS[k].label}: ${what}, as the ${me}`}
              onClick={() => {
                setRefused(null);
                if (needsNote(k)) setAsking(open === k ? null : k);
                else answer(k, "");
              }}
            >
              {ANSWERS[k].label}
            </Button>
          ))}
        </div>
      )}
      {refused && !open && (
        <p role="alert" className="mt-2 text-amber-700">
          {refused}
        </p>
      )}
      {open && (
        <div className="mt-3 max-w-xl">
          <label htmlFor={id} className="block font-medium text-ink-900">
            {open === "shown" ? "What evidence do you hold?" : open === "evidence" ? "What do you need to see?" : "Why?"}
          </label>
          <textarea id={id} rows={2} maxLength={500} className="control mb-2 mt-1" value={note} onChange={(x) => setNote(x.target.value)} />
          <ExplainButton variant="secondary" missing={answerProblem(lent, entries, e.id, me, open, note)} onClick={() => answer(open, note)}>
            Add this to the record
          </ExplainButton>
        </div>
      )}
    </li>
  );
}
