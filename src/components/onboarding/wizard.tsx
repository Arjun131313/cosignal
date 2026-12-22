"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, Check, RotateCcw, UserRound } from "lucide-react";
import { REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import {
  CAPITAL_BANDS,
  INVESTOR_CATEGORIES,
  RISK_QUESTIONS,
  allPassed,
  investorAsSeenByOperator,
  investorChecks,
  lookupFixtureCompany,
  operatorChecks,
  riskMistakes,
  simulateIdentity,
  type CapitalBand,
  type Check as CheckRow,
  type InvestorState,
  type OperatorState,
  type SimulatedOutcome,
  type TrackRecordEntry,
} from "@/lib/onboarding";
import { ScopedBadge, buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { ExplainButton as Action } from "@/components/explain-button";
import { resetJoin, setJoin, useJoin } from "./store";

const TODAY = "2026-12-18";

const INVESTOR_STEPS = ["About you", "Preferences", "Risks", "Identity", "Proof of funds", "Your checks"] as const;
const OPERATOR_STEPS = ["You and your company", "Track record", "Identity", "References", "Your checks"] as const;

/** Steps the real sign-up does not have today. */
const PLANNED: ReadonlySet<string> = new Set(["Identity", "Proof of funds", "References"]);
const TODAY_NOTE: Record<string, string> = {
  Risks: "Signing up today asks the same questions.",
  Identity: "Planned. We do not ask for photo ID today. If we add this check, a specialist provider will run it.",
  "Proof of funds": "Planned. We do not ask for bank statements today. If we add this check, a specialist provider will run it.",
  References: "Planned. We do not ask for references today.",
  "About you": "Signing up today asks for these too. Operators never see your country, experience or investor category. The other side of a loan you record sees your name.",
  Preferences: "Signing up today asks for these too. Operators never see how much you might lend.",
  "Track record": "Today your loan track record comes only from loans you record with the investor. You can type in past projects, which are kept apart and labelled self-reported.",
};

const input = "h-11 w-full rounded-lg border border-line bg-white px-3 text-[0.95rem]";
const label = "grid gap-1.5 text-sm font-medium text-ink-900";

export function JoinWizard() {
  const s = useJoin();
  if (!s.side) return <ChooseSide />;
  const steps = s.side === "investor" ? INVESTOR_STEPS : OPERATOR_STEPS;
  const step = Math.min(s.step, steps.length - 1);
  const go = (n: number) => setJoin((x) => ({ ...x, step: Math.max(0, Math.min(steps.length - 1, n)) }));
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label="Sign-up steps" className="min-w-0">
        <ol className="no-scrollbar relative flex gap-1 overflow-x-auto lg:flex-col">
          {steps.map((t, i) => (
            <li key={t} className="shrink-0">
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={cx("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm", i === step ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-white")}
              >
                <span className={cx("grid h-5 w-5 place-items-center rounded-full text-xs font-semibold", i === step ? "bg-white text-ink-900" : "bg-ink-100")}>{i + 1}</span>
                {t}
                {PLANNED.has(t) && <span className={cx("text-xs", i === step ? "text-white/80" : "text-ink-600")}>Planned</span>}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={resetJoin} className="mt-3 inline-flex items-center gap-1.5 px-3 text-xs text-ink-500 hover:text-ink-900">
          <RotateCcw size={12} aria-hidden="true" /> Start again
        </button>
      </nav>
      <section aria-labelledby="step-title" className="min-w-0 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold text-brick-600">
          {s.side === "investor" ? "Capital investor" : "Operator"}: step {step + 1} of {steps.length}
        </p>
        <h2 id="step-title" className="mt-1 font-display text-2xl text-ink-900">
          {steps[step]}
        </h2>
        {TODAY_NOTE[steps[step]] && (
          <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm font-medium text-ink-800" data-testid="today-note">
            {TODAY_NOTE[steps[step]]}
          </p>
        )}
        <div className="mt-5">{s.side === "investor" ? <InvestorStep step={step} s={s.investor} next={() => go(step + 1)} /> : <OperatorStep step={step} s={s.operator} next={() => go(step + 1)} />}</div>
      </section>
    </div>
  );
}

function ChooseSide() {
  const pick = (side: "investor" | "operator") => setJoin((x) => ({ ...x, side, step: 0 }));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {(
        [
          ["investor", UserRound, "I have capital to lend", "Your preferences, then the risk questions, and the identity and proof of funds checks we plan to add."],
          ["operator", Building2, "I run property projects", "Companies House lookup and your track record, then the identity and reference checks we plan to add."],
        ] as const
      ).map(([side, Icon, title, text]) => (
        <button key={side} type="button" onClick={() => pick(side)} className="lift rounded-[var(--radius-card)] border border-line bg-white p-6 text-left">
          <Icon size={24} className="text-brick-600" aria-hidden="true" />
          <span className="mt-3 block font-semibold text-ink-900">{title}</span>
          <span className="mt-1 block text-sm text-ink-700">{text}</span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Investor                                                             */
/* ------------------------------------------------------------------ */

function updInvestor(patch: Partial<InvestorState>) {
  setJoin((x) => ({ ...x, investor: { ...x.investor, ...patch } }));
}

function InvestorStep({ step, s, next }: { step: number; s: InvestorState; next: () => void }) {
  if (step === 0)
    return (
      <div className="grid gap-4">
        <DemoNote />
        <label className={label}>
          Name
          <input className={input} value={s.name} onChange={(e) => updInvestor({ name: e.target.value })} />
        </label>
        <label className={label}>
          Country of residence
          <select className={input} value={s.country} onChange={(e) => updInvestor({ country: e.target.value })}>
            {["United Kingdom", "Ireland", "United Arab Emirates", "Singapore", "Other"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <Radios
          legend="Have you lent privately to a property business before?"
          name="experience"
          value={s.experience}
          options={[
            ["none", "No, this would be my first time"],
            ["some", "Once or twice"],
            ["regular", "Regularly"],
          ]}
          onChange={(v) => updInvestor({ experience: v as InvestorState["experience"] })}
        />
        <label className={label}>
          Which investor category do you think you fall into?
          <select className={input} value={s.category} onChange={(e) => updInvestor({ category: e.target.value as InvestorState["category"] })}>
            <option value="">Choose one</option>
            {INVESTOR_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <span className="text-xs font-normal text-ink-500">Self-declared. We do not assess it, and which categories can take part waits on specialist regulatory advice.</span>
        </label>
        <Next onClick={next} missing={!s.name.trim() ? "Add a name." : !s.experience ? "Say whether you have lent before." : !s.category ? "Choose an investor category." : null} />
      </div>
    );
  if (step === 1)
    return (
      <div className="grid gap-5">
        <Chips legend="Strategies you are interested in" all={STRATEGIES} selected={s.strategies} onChange={(v) => updInvestor({ strategies: v })} />
        <Chips legend="Regions" all={REGIONS} selected={s.regions} onChange={(v) => updInvestor({ regions: v })} />
        <label className={label}>
          Capital you might lend in total
          <select className={input} value={s.declaredBand} onChange={(e) => updInvestor({ declaredBand: e.target.value as CapitalBand })}>
            <option value="">Choose a range</option>
            {CAPITAL_BANDS.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
          <span className="text-xs font-normal text-ink-500">Only you see this range. Operators never do. Operators never do.</span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          {(["Shortest loan", "Longest loan"] as const).map((t, i) => (
            <label key={t} className={label}>
              {t}
              <select
                className={input}
                value={s.durationMonths[i]}
                onChange={(e) => {
                  const d: [number, number] = [...s.durationMonths];
                  d[i] = Number(e.target.value);
                  if (d[0] > d[1]) d[1 - i] = d[i];
                  updInvestor({ durationMonths: d });
                }}
              >
                {[3, 6, 9, 12, 18, 24, 36].map((m) => (
                  <option key={m} value={m}>
                    {m} months
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Next onClick={next} missing={!s.strategies.length ? "Choose at least one strategy." : !s.regions.length ? "Choose at least one region." : !s.declaredBand ? "Choose a range for the capital you might lend." : null} />
      </div>
    );
  if (step === 2) return <RiskStep s={s} next={next} />;
  if (step === 3) return <IdentityStep done={s.identity} onRun={(o) => updInvestor({ identity: simulateIdentity(o, TODAY) })} next={next} />;
  if (step === 4)
    return (
      <ProofOfFundsStep
        declared={s.declaredBand}
        done={s.proofOfFunds}
        onRun={(evidenced) => updInvestor({ proofOfFunds: { evidenced, checkedOn: TODAY } })}
        state={investorChecks(s).find((c) => c.key === "proof-of-funds")!}
        next={next}
      />
    );
  const checks = investorChecks(s);
  const seen = investorAsSeenByOperator(s);
  const own = investorAsSeenByOperator({ ...s, discoverable: true })!;
  return (
    <div className="grid gap-5">
      <Summary checks={checks} />
      <div className="rounded-lg border border-line bg-paper p-4 text-sm" data-testid="operator-view">
        <p className="font-semibold text-ink-900">What an operator would see about you</p>
        {seen ? (
          <ul className="mt-2 space-y-1 text-ink-700">
            <li>Checks passed: {seen.checksPassed.length ? seen.checksPassed.join(", ") : "none yet"}</li>
            <li>Interested in: {seen.strategies.join(", ") || "not set"}</li>
            <li>Regions: {seen.regions.join(", ") || "not set"}</li>
            <li>
              Loan length: {seen.durationMonths[0]} to {seen.durationMonths[1]} months
            </li>
          </ul>
        ) : (
          <p className="mt-2 text-ink-700">
            Nothing. Operators cannot find you. If you turn this on below, they would see only: checks passed ({own.checksPassed.join(", ") || "none yet"}),
            the strategies and regions you chose, and your loan length.
          </p>
        )}
        <p className="mt-2 text-xs text-ink-500">Never your name until you choose to talk, and never your documents, balances or how much you might lend.</p>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={s.discoverable} onChange={(e) => updInvestor({ discoverable: e.target.checked })} />
        <span>Let operators who have completed their sign-up checks find this anonymous profile in the marketplace. Off unless you turn it on, and you can turn it off at any time.</span>
      </label>
      <Finish ready={allPassed(checks)} side="investor" />
    </div>
  );
}

function RiskStep({ s, next }: { s: InvestorState; next: () => void }) {
  const [checked, setChecked] = useState(false);
  const mistakes = riskMistakes(s.risk);
  return (
    <div className="grid gap-5">
      <p className="text-sm text-ink-700">{RISK_QUESTIONS.length} quick questions. There is no score: you just need to have read the key risks before going further.</p>
      {RISK_QUESTIONS.map((q) => {
        const wrong = checked && mistakes.includes(q.key);
        return (
          <fieldset key={q.key} className={cx("rounded-lg border p-4", wrong ? "border-amber-600/40 bg-amber-50" : "border-line")}>
            <legend className="px-1 text-sm font-medium text-ink-900">{q.q}</legend>
            <div className="mt-2 grid gap-2">
              {q.options.map((o, i) => (
                <label key={o} className="flex items-start gap-2 text-sm">
                  <input type="radio" name={`risk-${q.key}`} className="mt-1" checked={s.risk[q.key] === i} onChange={() => updInvestor({ risk: { ...s.risk, [q.key]: i } })} />
                  {o}
                </label>
              ))}
            </div>
            {wrong && <p className="mt-2 text-sm text-amber-700">{q.why}</p>}
          </fieldset>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={buttonClass("secondary")} onClick={() => setChecked(true)}>
          Check my answers
        </button>
        {checked && mistakes.length === 0 && (
          <span className="inline-flex items-center gap-1 text-sm text-signal-700" data-testid="risk-ok">
            <Check size={16} aria-hidden="true" /> All understood
          </span>
        )}
      </div>
      <Next onClick={next} onBlocked={() => setChecked(true)} missing={mistakes.length ? "Some answers need another look. They are highlighted above." : null} />
    </div>
  );
}

function ProofOfFundsStep({ declared, done, onRun, state, next }: { declared: CapitalBand | ""; done?: { evidenced: CapitalBand }; onRun: (b: CapitalBand) => void; state: CheckRow; next: () => void }) {
  const [band, setBand] = useState<CapitalBand>(done?.evidenced ?? (declared || "10-50"));
  return (
    <div className="grid gap-4">
      <DemoNote>
        In the real service a specialist provider would read a bank or investment statement you connect. Here you choose what the provider would have
        found. Nothing is uploaded.
      </DemoNote>
      <label className={label}>
        Funds the provider would see evidence for
        <select className={input} value={band} onChange={(e) => setBand(e.target.value as CapitalBand)}>
          {CAPITAL_BANDS.map((b) => (
            <option key={b.key} value={b.key}>
              {b.label}
            </option>
          ))}
        </select>
      </label>
      <Action onClick={() => onRun(band)} missing={!declared ? "Choose a range under Preferences first." : null}>
        Send to provider (simulated)
      </Action>
      {done && <Result c={state} />}
      <Next onClick={next} missing={!done ? "Send it to the provider first." : state.state !== "passed" ? "The evidence is below the range you declared. Pick a lower range under Preferences, or simulate more evidence." : null} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Operator                                                             */
/* ------------------------------------------------------------------ */

function updOperator(patch: Partial<OperatorState>) {
  setJoin((x) => ({ ...x, operator: { ...x.operator, ...patch } }));
}

function OperatorStep({ step, s, next }: { step: number; s: OperatorState; next: () => void }) {
  const checks = operatorChecks(s);
  if (step === 0) return <CompanyStep s={s} checks={checks} next={next} />;
  if (step === 1) return <TrackRecordStep s={s} next={next} />;
  if (step === 2) return <IdentityStep done={s.identity} onRun={(o) => updOperator({ identity: simulateIdentity(o, TODAY) })} next={next} />;
  if (step === 3)
    return (
      <div className="grid gap-4">
        <p className="text-sm text-ink-700">Two professionals who know your work. Our staff contact them; you never see what they say.</p>
        {s.references.map((r, i) => (
          <label key={r.role} className={label}>
            {r.role} (fictional name)
            <input
              className={input}
              value={r.name}
              onChange={(e) => updOperator({ references: s.references.map((x, j) => (j === i ? { ...x, name: e.target.value, contacted: undefined, replied: undefined } : x)) })}
            />
          </label>
        ))}
        <Action
          missing={s.references.some((r) => !r.name.trim()) ? "Add a name for both references." : null}
          onClick={() => updOperator({ references: s.references.map((r) => ({ ...r, contacted: TODAY })) })}
        >
          Ask staff to contact them (simulated)
        </Action>
        {s.references.every((r) => r.contacted) && (
          <Action variant="secondary" missing={null} onClick={() => updOperator({ references: s.references.map((r) => ({ ...r, replied: TODAY })) })}>
            Simulate replies from both references
          </Action>
        )}
        <Result c={checks.find((c) => c.key === "references")!} />
        <Next
          onClick={next}
          missing={s.references.some((r) => !r.contacted) ? "Ask staff to contact both references first." : s.references.some((r) => !r.replied) ? "Staff are still waiting for replies. Simulate them above." : null}
        />
      </div>
    );
  return (
    <div className="grid gap-5">
      <Summary checks={checks} />
      <Finish ready={allPassed(checks)} side="operator" />
    </div>
  );
}

function CompanyStep({ s, checks, next }: { s: OperatorState; checks: CheckRow[]; next: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const lookup = () => {
    const r = lookupFixtureCompany(s.companyNumber);
    if (r === "not_fictional") return setError("In the demonstration only fictional numbers starting ZZ can be looked up. Try ZZ000001.");
    if (!r) return setError("No fictional company has that number. Try ZZ000001, ZZ000002, ZZ000003 or ZZ000004.");
    setError(null);
    updOperator({ company: { number: r.profile.company_number, checkedOn: TODAY }, directorConfirmed: undefined });
  };
  const bundle = s.company ? lookupFixtureCompany(s.company.number) : null;
  const directors = checks.find((c) => c.key === "directors");
  const possibleMatch = !!s.company && !s.directorConfirmed && directors?.detail.startsWith("Possible match");
  return (
    <div className="grid gap-4">
      <DemoNote>Uses fictional Companies House records. ZZ000001 passes; ZZ000002, ZZ000003 and ZZ000004 show what staff would be asked to review.</DemoNote>
      <label className={label}>
        Your name, as on the register
        <input className={input} value={s.name} onChange={(e) => updOperator({ name: e.target.value, directorConfirmed: undefined })} />
      </label>
      <div className="grid gap-1.5">
        <label htmlFor="company-number" className="text-sm font-medium text-ink-900">
          Company number
        </label>
        <div className="flex gap-2">
          <input id="company-number" className={input} value={s.companyNumber} onChange={(e) => updOperator({ companyNumber: e.target.value, company: undefined })} />
          <button type="button" className={cx(buttonClass("primary"), "h-11 shrink-0 whitespace-nowrap")} onClick={lookup}>
            Look up
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-rust-700">
            {error}
          </p>
        )}
      </div>
      {bundle && typeof bundle === "object" && (
        <p className="text-sm text-ink-700" data-testid="company-found">
          Found <b>{bundle.profile.company_name}</b>, incorporated {formatDate(bundle.profile.date_of_creation ?? "")}.
        </p>
      )}
      {s.company && (
        <div className="grid gap-2 sm:grid-cols-3">
          {checks
            .filter((c) => ["companies-house", "directors", "insolvency"].includes(c.key))
            .map((c) => (
              <Result key={c.key} c={c} />
            ))}
        </div>
      )}
      {possibleMatch && (
        <Action variant="secondary" missing={null} onClick={() => updOperator({ directorConfirmed: TODAY })}>
          Simulate staff confirming the director match
        </Action>
      )}
      <Next onClick={next} missing={!s.company ? "Look up your company first." : null} />
    </div>
  );
}

function TrackRecordStep({ s, next }: { s: OperatorState; next: () => void }) {
  const [p, setP] = useState<TrackRecordEntry>({ project: "Four-bed HMO (fictional)", year: 2024, amountPounds: 90_000, outcome: "repaid_on_time" });
  const OUTCOMES: [TrackRecordEntry["outcome"], string][] = [
    ["repaid_on_time", "Repaid on time"],
    ["repaid_late", "Repaid late"],
    ["running", "Still running"],
    ["defaulted", "Defaulted"],
  ];
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          Years in property
          <input type="number" min={0} max={60} className={input} value={s.yearsExperience} onChange={(e) => updOperator({ yearsExperience: Number(e.target.value) })} />
        </label>
        <div />
      </div>
      <Chips legend="Strategies" all={STRATEGIES} selected={s.strategies} onChange={(v) => updOperator({ strategies: v })} />
      <fieldset className="rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-medium text-ink-900">Add a past loan</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Project
            <input className={input} value={p.project} onChange={(e) => setP({ ...p, project: e.target.value })} />
          </label>
          <label className={label}>
            Year
            <input type="number" className={input} value={p.year} onChange={(e) => setP({ ...p, year: Number(e.target.value) })} />
          </label>
          <label className={label}>
            Amount borrowed (£)
            <input type="number" step={5000} className={input} value={p.amountPounds} onChange={(e) => setP({ ...p, amountPounds: Number(e.target.value) })} />
          </label>
          <label className={label}>
            Outcome
            <select className={input} value={p.outcome} onChange={(e) => setP({ ...p, outcome: e.target.value as TrackRecordEntry["outcome"] })}>
              {OUTCOMES.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Action
          variant="secondary"
          missing={!p.project.trim() ? "Name the project." : !(p.amountPounds > 0) ? "Enter the amount borrowed." : null}
          onClick={() => updOperator({ projects: [...s.projects, p], completeDeclaration: false })}
        >
          Add loan
        </Action>
      </fieldset>
      {s.projects.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line text-sm" data-testid="projects">
          {s.projects.map((x, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
              <span>
                {x.project}, {x.year}
              </span>
              <span className="num">
                {formatPounds(x.amountPounds)}, {OUTCOMES.find((o) => o[0] === x.outcome)![1]}, self-reported
              </span>
            </li>
          ))}
        </ul>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={s.completeDeclaration} onChange={(e) => updOperator({ completeDeclaration: e.target.checked })} />
        <span>I have listed every private loan from the last five years, including late repayments and defaults. I understand bad outcomes stay on my record.</span>
      </label>
      <Next onClick={next} missing={!s.projects.length ? "Add at least one past loan." : !s.completeDeclaration ? "Tick the declaration that your list is complete." : null} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

function IdentityStep({ done, onRun, next }: { done?: { outcome: SimulatedOutcome }; onRun: (o: SimulatedOutcome) => void; next: () => void }) {
  const [outcome, setOutcome] = useState<SimulatedOutcome>(done?.outcome ?? "pass");
  return (
    <div className="grid gap-4">
      <DemoNote>In the real service you would photograph your ID and take a selfie with an identity provider. Here you choose the result. Nothing is uploaded.</DemoNote>
      <Radios
        legend="Result to simulate"
        name="id-outcome"
        value={outcome}
        options={[
          ["pass", "Clear match"],
          ["attention", "Unclear match (goes to staff)"],
        ]}
        onChange={(v) => setOutcome(v as SimulatedOutcome)}
      />
      <Action onClick={() => onRun(outcome)} missing={null}>
        Run identity check (simulated)
      </Action>
      {done && <p className="text-sm text-ink-700" data-testid="identity-result">{done.outcome === "pass" ? "Identity matched (simulated)." : "Sent to staff for review. You can carry on, but the check stays amber until they confirm it."}</p>}
      <Next onClick={next} missing={!done ? "Run the identity check first." : null} />
    </div>
  );
}

function Summary({ checks }: { checks: CheckRow[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="check-summary">
      {checks.map((c) => (
        <Result key={c.key} c={c} />
      ))}
    </div>
  );
}

function Result({ c }: { c: CheckRow }) {
  const ok = c.state === "passed" ? true : c.state === "attention" ? "warn" : false;
  const status =
    c.state === "declared"
      ? c.key === "track-record"
        ? "self-reported"
        : "completed by you"
      : { passed: "Passed", attention: "Needs staff review", pending: "In progress", not_started: "Not done yet" }[c.state];
  return (
    <ScopedBadge
      ok={ok}
      title={`${c.label}: ${status}`}
      detail={c.detail}
      limit={
        <>
          {c.source}
          {c.checkedOn ? `, ${formatDate(c.checkedOn)}` : ""}. {c.limit}
        </>
      }
    />
  );
}

function Finish({ ready, side }: { ready: boolean; side: "investor" | "operator" }) {
  return (
    <div className={cx("rounded-lg p-4 text-sm", ready ? "bg-signal-50 text-ink-900" : "bg-paper text-ink-700")} data-testid="finish">
      <p className="font-semibold">{ready ? "All checks passed in the demonstration." : "Some checks still need you or our staff."}</p>
      <p className="mt-1">
        {side === "investor"
          ? "Next you would browse operators and developments. Introductions stay off for real users until we have written specialist regulatory advice."
          : "Next you can list a development and look for investors. Introductions stay off for real users until we have written specialist regulatory advice."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {side === "investor" ? (
          <>
            <Link href="/marketplace" className={buttonClass("primary", "sm")}>
              Explore the marketplace
            </Link>
            <Link href="/demo/investor" className={buttonClass("secondary", "sm")}>
              See the investor dashboard
            </Link>
          </>
        ) : (
          <>
            <Link href="/demo/list" className={buttonClass("primary", "sm")}>
              List a development
            </Link>
            <Link href="/marketplace/investors" className={buttonClass("secondary", "sm")}>
              Browse investor profiles
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function DemoNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
      {children ?? "Demonstration: fictional details are filled in. Nothing you type is sent anywhere; it stays in this browser."}
    </p>
  );
}

function Next({ onClick, onBlocked, missing }: { onClick: () => void; onBlocked?: () => void; missing: string | null }) {
  return (
    <div className="flex justify-end border-t border-line pt-4 text-right">
      <Action onClick={onClick} onBlocked={onBlocked} missing={missing}>
        Continue
      </Action>
    </div>
  );
}

function Radios({ legend, name, value, options, onChange }: { legend: string; name: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-900">{legend}</legend>
      <div className="mt-2 grid gap-2">
        {options.map(([k, v]) => (
          <label key={k} className="flex items-center gap-2 text-sm">
            <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />
            {v}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Chips({ legend, all, selected, onChange }: { legend: string; all: readonly string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-900">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {all.map((x) => {
          const on = selected.includes(x);
          return (
            <label key={x} className={cx("relative cursor-pointer rounded-md px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink-900 py-1.5 text-sm ring-1 ring-inset", on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-700 ring-line")}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? selected.filter((y) => y !== x) : [...selected, x])} />
              {x}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
