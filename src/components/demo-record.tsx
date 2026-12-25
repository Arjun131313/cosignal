"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import type { DealParty, MilestoneEventKind } from "@/lib/database.types";
import { EVENT_LABELS, PARTY_LABELS, STATUS_LABELS, availableActions, isComplete, milestoneStatus, outOfOrderWarning, partyPosition, progress, repaymentProblem, repaymentUnsupported, UNSUPPORTED_REPAYMENT } from "@/lib/milestones";
import { formatDate, formatPounds } from "@/lib/format";
import type { MoneyEntry } from "@/lib/loan-money";
import { developmentFor, loanRefFor, type LoanEvent } from "@/lib/introductions";
import { INVESTOR_LOANS, LOAN_STEPS, developmentBySlug, operatorBySlug, placeLabel } from "@/lib/marketplace";
import { ExplainButton } from "./explain-button";
import { replaceIntro, useIntros } from "./introductions/store";
import { Tag } from "./market/primitives";
import { LoanMoney } from "./loan-money";
import { KeyState, StatusPill, TwoKeys } from "./deal-ui";
import { Button, cx } from "./ui";

/**
 * A self-contained, fictional loan record that runs entirely in the browser.
 * Nothing is saved or sent anywhere. It uses the same status rules as the
 * real app (src/lib/milestones.ts), so what you see here is what members see.
 */

const MILESTONES = LOAN_STEPS;

const DEMO_NOTES: Partial<Record<MilestoneEventKind, string>> = {
  dispute: "Demo note: the dates recorded do not match my records.",
  delay: "Demo note: the planning officer's visit moved by three weeks.",
};

type DemoEvent = LoanEvent;

/** The same fictional loan as L-1042 on the investor dashboard and the homepage. */
const LOAN = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;

const START: DemoEvent[] = LOAN.milestones
  .flatMap((m, milestone) => [
    ...(m.op ? [{ milestone, party: "operator" as const, kind: "confirm" as const }] : []),
    ...(m.inv ? [{ milestone, party: "investor" as const, kind: "confirm" as const }] : []),
  ])
  .map((e, i) => ({ id: i + 1, ...e }));

type Loan = { ref: string; lent: number; title: string; href: string; where: string; operator: string; terms: string; kept: string };

function describe(ref: string, slug: string, lent: number, terms: string, kept: string): Loan {
  const d = developmentBySlug(slug)!;
  return { ref, lent, title: d.title, href: `/marketplace/developments/${slug}`, where: placeLabel(d.place), operator: operatorBySlug(d.operatorSlug)!.company, terms, kept };
}

const EXAMPLE = describe(LOAN.id, LOAN.developmentSlug, LOAN.capital, `${formatPounds(LOAN.capital)}, due back on ${formatDate(LOAN.due)}`, "Nothing you do here is saved.");

/** The example loan, or the loan an introduction turned into (?intro=INT-102), on the same development and terms. */
export function DemoLoan() {
  const id = useSearchParams().get("intro");
  const intro = useIntros().intros.find((i) => i.id === id && i.status === "terms_recorded" && i.terms);
  if (!intro) return <DemoRecord />;
  const loan = describe(loanRefFor(intro.id), developmentFor(intro)!.slug, intro.terms!.amount, `${formatPounds(intro.terms!.amount)} for ${intro.terms!.months} months`, "Kept in this browser only.");
  return (
    <>
      <Link href={`/demo/introductions?id=${intro.id}`} className="mb-4 inline-block text-sm font-semibold text-brick-600 hover:underline">
        Back to introduction {intro.id}
      </Link>
      <Record key={intro.id} loan={loan} events={intro.loanEvents} onChange={(loanEvents) => replaceIntro({ ...intro, loanEvents })} money={intro.loanMoney} onMoney={(loanMoney) => replaceIntro({ ...intro, loanMoney })} onReset={() => replaceIntro({ ...intro, loanEvents: intro.loanEvents.slice(0, 2), loanMoney: [] })} />
    </>
  );
}

export function DemoRecord() {
  const [events, setEvents] = useState<DemoEvent[]>(START);
  const [money, setMoney] = useState<MoneyEntry[]>([]);
  return (
    <Record
      loan={EXAMPLE}
      events={events}
      onChange={setEvents}
      money={money}
      onMoney={setMoney}
      onReset={() => {
        setEvents(START);
        setMoney([]);
      }}
    />
  );
}

const OFFERED: MilestoneEventKind[] = ["confirm", "dispute", "delay"];

function Record({ loan, events, money, onChange, onMoney, onReset }: { loan: Loan; events: DemoEvent[]; money: MoneyEntry[]; onChange: (e: DemoEvent[]) => void; onMoney: (m: MoneyEntry[]) => void; onReset: () => void }) {
  const [me, setMe] = useState<DealParty>("investor");
  /** A step pressed out of order, waiting for a second press. */
  const [asking, setAsking] = useState<{ milestone: number; party: DealParty } | null>(null);
  const groupId = useId();

  const byMilestone = MILESTONES.map((_, i) => events.filter((e) => e.milestone === i));
  const statuses = byMilestone.map((ev) => milestoneStatus(ev));

  const steps = MILESTONES.map((title, i) => ({
    pos: i + 1,
    title,
    status: statuses[i],
    operator_position: partyPosition(byMilestone[i], "operator"),
    investor_position: partyPosition(byMilestone[i], "investor"),
  }));

  const unsupported = repaymentUnsupported(steps);
  const counted = progress(statuses);
  const p = { ...counted, complete: counted.complete - (unsupported ? 1 : 0) };
  /** Why the step being asked about cannot simply be confirmed. */
  const blocked = asking ? repaymentProblem(steps, asking.milestone + 1, byMilestone[asking.milestone], me) : null;

  function press(milestone: number, kind: MilestoneEventKind) {
    if (kind === "confirm" && (repaymentProblem(steps, milestone + 1, byMilestone[milestone], me) || outOfOrderWarning(steps, milestone + 1, me))) setAsking({ milestone, party: me });
    else act(milestone, kind);
  }

  function record(...added: Pick<DemoEvent, "milestone" | "kind" | "note">[]) {
    setAsking(null);
    const next = events.length ? events[events.length - 1].id + 1 : 1;
    onChange([...events, ...added.map((e, i) => ({ ...e, id: next + i, party: me }))]);
  }

  const act = (milestone: number, kind: MilestoneEventKind) => record({ milestone, kind, note: DEMO_NOTES[kind] });

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="demo-record-title" className="rounded-[var(--radius-card)] border border-line bg-white">
          <header className="flex flex-col gap-4 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="demo-record-title" className="font-semibold text-ink-900">
                <Link href={loan.href} className="hover:underline">
                  {loan.title}, {loan.where}
                </Link>
              </h2>
              <p className="text-sm text-ink-700">
                {loan.ref} with {loan.operator}: {loan.terms}
              </p>
              <p className="text-xs text-ink-500">Fictional. {loan.kept}</p>
            </div>
            <fieldset>
              <legend className="mb-1 text-xs font-semibold text-ink-700">You are acting as</legend>
              <div className="inline-flex rounded-md bg-ink-100 p-0.5">
                {(["operator", "investor"] as DealParty[]).map((party) => (
                  <label
                    key={party}
                    className={cx(
                      "cursor-pointer rounded-[5px] px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-700",
                      me === party ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900",
                    )}
                  >
                    <input type="radio" name={`${groupId}-side`} value={party} checked={me === party} onChange={() => setMe(party)} className="sr-only" />
                    {party === "operator" ? "The operator" : "The investor"}
                  </label>
                ))}
              </div>
            </fieldset>
          </header>

          <div className="px-5 pt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-ink-700">
                <span className="num font-semibold text-ink-900">{p.complete}</span> of {p.total} confirmed by both
              </span>
              {p.disputed > 0 && <span className="font-semibold text-rust-700">{p.disputed} disputed</span>}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
              <motion.div className="h-full rounded-full bg-signal-600" initial={false} animate={{ width: `${(p.complete / p.total) * 100}%` }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} />
            </div>
          </div>

          <ol className="mt-3 divide-y divide-line">
            {MILESTONES.map((title, i) => {
              const ev = byMilestone[i];
              const status = statuses[i];
              const op = partyPosition(ev, "operator");
              const inv = partyPosition(ev, "investor");
              const actions = availableActions(ev, me).filter((a) => OFFERED.includes(a.kind));
              const rule = i === MILESTONES.length - 1 && unsupported ? "amber" : STATUS_LABELS[status].tone;
              return (
                <li key={title} data-testid={`demo-milestone-${i + 1}`} className="relative px-5 py-4">
                  <span
                    aria-hidden="true"
                    className={cx(
                      "absolute inset-y-3 left-0 w-[3px] rounded-r-full",
                      rule === "signal" ? "bg-signal-600" : rule === "rust" ? "bg-rust-600" : rule === "amber" ? "bg-amber-600" : "bg-transparent",
                    )}
                  />
                  <div className="grid grid-cols-[1.25rem_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[1.25rem_auto_minmax(0,1fr)_auto]">
                    <span className="num text-sm text-ink-400">{i + 1}</span>
                    <TwoKeys operator={op} investor={inv} />
                    <span className="font-medium text-ink-900">{title}</span>
                    <motion.span
                      key={status}
                      className="col-start-3 sm:col-start-auto"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      {i === MILESTONES.length - 1 && unsupported ? <Tag tone="warn">Exception, not counted</Tag> : <StatusPill status={status} />}
                    </motion.span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 pl-8">
                    <span className="flex flex-wrap gap-x-4 gap-y-1">
                      <KeyState who="Operator" position={op} />
                      <KeyState who="Investor" position={inv} />
                    </span>
                    {actions.length > 0 && (
                      <span className="flex flex-wrap gap-1.5">
                        {actions.map((a) => (
                          <Button
                            key={a.kind}
                            size="sm"
                            variant={a.kind === "confirm" ? "secondary" : "ghost"}
                            onClick={() => press(i, a.kind)}
                            aria-label={`${a.label}: ${title}, as the ${me === "investor" ? "investor" : "operator"}`}
                          >
                            {a.label}
                          </Button>
                        ))}
                      </span>
                    )}
                  </div>
                  {i === MILESTONES.length - 1 && unsupported && (
                    <p className="ml-8 mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">{UNSUPPORTED_REPAYMENT}</p>
                  )}
                  {asking?.milestone === i && asking.party === me && blocked && (
                    <Exception
                      why={blocked}
                      onBack={() => setAsking(null)}
                      onRecord={(note) => record({ milestone: i, kind: "evidence", note }, { milestone: i, kind: "confirm", note: undefined })}
                    />
                  )}
                  {asking?.milestone === i && asking.party === me && !blocked && (
                    <div role="alert" className="ml-8 mt-3 grid justify-items-start gap-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">
                      <p>{outOfOrderWarning(steps, i + 1, me)}</p>
                      <span className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => act(i, "confirm")}>
                          Yes, confirm it
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setAsking(null)}>
                          Go back
                        </Button>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <LoanMoney lent={loan.lent} me={me} entries={money} funded={isComplete(statuses[2])} repaid={isComplete(statuses[MILESTONES.length - 1])} onChange={onMoney} />
        </section>

        <aside aria-labelledby="demo-history-title" className="flex flex-col rounded-[var(--radius-card)] border border-line bg-white">
          <header className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 id="demo-history-title" className="font-semibold text-ink-900">
              History
            </h2>
            <Button variant="ghost" size="sm" onClick={() => {
              onReset();
              setAsking(null);
            }}>
              <RotateCcw size={14} aria-hidden="true" /> Start again
            </Button>
          </header>
          <p className="px-5 pt-3 text-xs text-ink-500">Newest first. In the real app nothing here can be edited or deleted, by anyone.</p>
          <ol aria-live="polite" className="max-h-[32rem] flex-1 space-y-0 overflow-y-auto px-5 py-3">
            <AnimatePresence initial={false}>
              {[...events].reverse().map((e) => (
                <motion.li
                  key={e.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="relative ml-[5px] border-l border-line py-2 pl-4">
                    <span
                      aria-hidden="true"
                      className={cx(
                        "absolute -left-[4.5px] top-3.5 h-2 w-2 rounded-full",
                        e.kind === "confirm" ? "bg-ink-900" : e.kind === "dispute" ? "bg-rust-600" : "bg-amber-600",
                      )}
                    />
                    <p className="text-sm text-ink-800">
                      <span className="font-semibold">{PARTY_LABELS[e.party]}</span> {EVENT_LABELS[e.kind]}{" "}
                      &ldquo;{MILESTONES[e.milestone]}&rdquo;
                    </p>
                    {e.note && <p className="mt-0.5 text-xs text-ink-500">{e.note}</p>}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </aside>
      </div>
    </MotionConfig>
  );
}

/** The slower way to confirm a repayment out of order: evidence first, and the record says it was an exception. */
function Exception({ why, onRecord, onBack }: { why: string; onRecord: (note: string) => void; onBack: () => void }) {
  const [text, setText] = useState("");
  const id = useId();
  return (
    <div role="alert" className="ml-8 mt-3 grid justify-items-start gap-2 rounded-lg bg-amber-100 px-3 py-3 text-sm text-amber-700">
      <p>{why}</p>
      <Button size="sm" variant="secondary" onClick={onBack}>
        Go back
      </Button>
      <details className="fold w-full">
        <summary>It was repaid early, or before it was recorded here</summary>
        <label htmlFor={id} className="mt-1 block font-medium text-ink-900">
          Evidence you hold
        </label>
        <textarea id={id} rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} className="control mb-2 mt-1" />
        <ExplainButton
          variant="secondary"
          missing={text.trim().length < 20 ? "Describe the evidence in a sentence (at least 20 characters), such as who issued it and its date." : null}
          onClick={() => onRecord(text.trim())}
        >
          Record it as an exception
        </ExplainButton>
      </details>
    </div>
  );
}
