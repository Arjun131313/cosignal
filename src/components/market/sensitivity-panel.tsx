"use client";

import { useId, useState } from "react";
import { ExplainButton } from "@/components/explain-button";
import { cx } from "@/components/ui";
import { formatPounds } from "@/lib/format";
import { SCENARIOS, applyScenario, defaultAssumptions, percent, scenarioOf, sensitivity, type Assumptions, type Development } from "@/lib/marketplace";
import { removeTest, saveProblem, saveTest, useSavedTests } from "./scenario-store";

/**
 * "What if" sliders for one development. Runs in the browser on the listing's
 * self-reported figures and the visitor's own assumptions. Shows amounts
 * owed and repaid, never a return.
 */
export function SensitivityPanel({ d }: { d: Development }) {
  const [a, setA] = useState<Assumptions>(() => defaultAssumptions(d));
  const s = sensitivity(d, a);
  const scenario = scenarioOf(d, a);
  // Number boxes keep their own text while someone types, so a reset has to remount them.
  const [resets, setResets] = useState(0);
  const refinance = d.exit.route === "Refinance";
  const set = <K extends keyof Assumptions>(k: K, v: Assumptions[K]) => setA((p) => ({ ...p, [k]: v }));
  const short = s.surplus < 0;

  return (
    <section aria-labelledby="h-sens" data-testid="sensitivity">
      <h3 id="h-sens" className="text-lg font-semibold text-ink-900">
        Test your own assumptions
      </h3>
      <p className="mt-1 max-w-[70ch] text-sm text-ink-600">
        Arithmetic on the operator&rsquo;s self-reported, fictional figures and your own. It is not a forecast, a valuation or advice. You could lose some or
        all of what you lend, and interest is never guaranteed.
      </p>

      <fieldset className="mt-5">
        <legend className="text-sm font-medium text-ink-900">How badly it goes</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {SCENARIOS.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={scenario === x.key}
              onClick={() => setA((p) => applyScenario(d, p, x.key))}
              className={cx("min-h-10 rounded-lg border px-3.5 text-sm font-medium", scenario === x.key ? "border-ink-900 bg-ink-900 text-white" : "border-line text-ink-700 hover:border-ink-300")}
            >
              {x.label}
            </button>
          ))}
        </div>
        <p className="mt-2 max-w-[70ch] text-sm text-ink-600" data-testid="sens-scenario">
          {scenario === null && "Your own mix: "}
          {[
            a.valueFall ? `value falls ${percent(a.valueFall)}` : "value as planned",
            a.costOverrun ? `build costs ${percent(a.costOverrun)} over` : "no overrun",
            a.delayMonths ? `${a.delayMonths} month${a.delayMonths === 1 ? "" : "s"} late` : "on time",
            refinance ? `new loan at ${percent(a.refinanceLtv)} of value` : `selling costs of ${percent(a.saleCost)}`,
          ].join(", ")}
          . {scenario !== null && scenario !== "base" && "We chose these round numbers. They do not say what is likely."}
        </p>
      </fieldset>

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden border border-line bg-line lg:grid-cols-4" aria-live="polite">
        <Fig
          k={refinance ? "The refinance would raise" : "The sale would raise"}
          v={formatPounds(s.exitProceeds)}
          note={
            {
              sale: `On the operator’s self-reported finished value of ${formatPounds(s.finishedValue)}`,
              untested: `On value alone. Rent not tested.`,
              value: `Set by the value. The rent would support ${formatPounds(s.rentCapacity ?? 0)}.`,
              rent: `Set by the rent. The value alone would allow ${formatPounds(s.valueCapacity)}.`,
            }[s.limitedBy]
          }
          testid="sens-raises"
        />
        <Fig
          k="Owed at the exit"
          v={formatPounds(s.owedAtExit)}
          note={[
            s.existingBorrowing ? `${formatPounds(s.existingBorrowing)} existing borrowing` : null,
            s.overrunCost ? `${formatPounds(s.overrunCost)} overrun` : null,
            `${formatPounds(s.principal)} private capital`,
            s.interestOwed ? `${formatPounds(s.interestOwed)} interest over ${s.months} months` : null,
          ]
            .filter(Boolean)
            .join(", ")}
        />
        <Fig
          k={short ? "Shortfall" : "Margin after everyone is repaid"}
          v={short ? `−${formatPounds(-s.surplus)}` : `+${formatPounds(s.surplus)}`}
          tone={short ? "bad" : undefined}
          note={
            short
              ? `${s.principalShortfall ? `${formatPounds(s.principalShortfall)} of the principal would not be repaid. ` : ""}Private capital and interest would get back ${percent(s.privateCapitalRecovered)}.`
              : `${s.limitedBy === "untested" ? "On value alone, with the rent not tested." : "Only if every assumption here holds."} This margin is not paid to private capital.`
          }
          testid="sens-surplus"
        />
        <Fig
          k="Lowest value that repays everyone"
          v={s.breakEvenValue === null ? "None" : formatPounds(s.breakEvenValue)}
          note={
            s.breakEvenFall === null
              ? "The rent limits the loan, so no value is high enough"
              : s.breakEvenFall > 0
                ? `The planned value can fall ${percent(s.breakEvenFall)} before anyone is short${s.limitedBy === "untested" ? ", on value alone" : ""}`
                : "Short even at the planned value, on these assumptions"
          }
          tone={s.breakEvenFall !== null && s.breakEvenFall > 0 ? undefined : "bad"}
          testid="sens-breakeven"
        />
      </dl>
      {refinance && (
        <div className="mt-3 max-w-[70ch] space-y-1 text-sm text-ink-700" data-testid="sens-icr">
          {s.rentCapacity === null ? (
            <p>
              <b>Rent limit unknown.</b> Enter the rent, the test rate and the rent needed to see whether the rent supports this loan.
              {s.breakEvenRent !== null && ` At that test rate, repaying everyone needs about ${formatPounds(s.breakEvenRent)} a month.`}
            </p>
          ) : (
            <p>
              Rent limit: {formatPounds(a.monthlyRent * 12)} a year ÷ ({percent(a.refinanceRate, 1)} × {percent(a.requiredCover)}) = <b className="num">{formatPounds(s.rentCapacity)}</b>.
              Value limit: {formatPounds(s.finishedValue)} × {percent(a.refinanceLtv)} = <b className="num">{formatPounds(s.valueCapacity)}</b>. The lower one is used.
              {s.breakEvenRent !== null && ` Repaying everyone needs about ${formatPounds(s.breakEvenRent)} a month.`}
            </p>
          )}
          {s.interestCover !== null && (
            <p>
              On the value limit, rent would cover <b className="num">{percent(s.interestCover)}</b> of the interest.
            </p>
          )}
        </div>
      )}
      <details className="fold mt-3 text-sm">
        <summary>Change the numbers yourself</summary>
        <div key={resets} className="grid gap-x-10 gap-y-5 pb-3 pt-2 md:grid-cols-2">
          <Slider label="Finished value falls by" value={a.valueFall} min={0} max={0.5} step={0.05} show={percent(a.valueFall)} onChange={(v) => set("valueFall", v)} />
          <Slider
            label="Build costs overrun by"
            hint={`Share of the ${formatPounds(d.refurbBudget)} refurbishment budget. We assume it is borrowed and repaid before private capital; the real order depends on the loan agreement and any charge.`}
            value={a.costOverrun}
            min={0}
            max={0.5}
            step={0.05}
            show={percent(a.costOverrun)}
            onChange={(v) => set("costOverrun", v)}
          />
          <Slider label="Delay beyond the planned term" value={a.delayMonths} min={0} max={24} step={1} show={`${a.delayMonths} month${a.delayMonths === 1 ? "" : "s"}`} onChange={(v) => set("delayMonths", v)} />
          <NumberField
            label="Interest to test, in per cent each year"
            hint="Your own figure, for arithmetic only. Listings never show one; terms are agreed privately. We assume it is added up and paid at the exit. Leave at 0 to look at the amount lent only."
            value={a.interestRate * 100}
            onChange={(v) => set("interestRate", v / 100)}
            step={0.5}
          />
          {refinance ? (
            <>
              <Slider
                label="The new lender lends"
                hint="Share of the finished value. A refinance may be offered on worse terms, or not at all."
                value={a.refinanceLtv}
                min={0.5}
                max={0.8}
                step={0.05}
                show={`${percent(a.refinanceLtv)} of value`}
                onChange={(v) => set("refinanceLtv", v)}
              />
              <NumberField label="Monthly rent to test (£)" hint="A new lender usually looks at the rent as well as the value. At 0, the rent is not tested." value={a.monthlyRent} onChange={(v) => set("monthlyRent", v)} step={100} />
              <NumberField
                label="Rate the new lender tests against, in per cent each year"
                hint="Your own figure, often higher than the rate actually charged. At 0, the rent is not tested."
                value={a.refinanceRate * 100}
                onChange={(v) => set("refinanceRate", v / 100)}
                step={0.5}
              />
              <NumberField
                label="Rent needed, as a percentage of the interest"
                hint="125% means £1.25 of rent for each £1 of interest. Lenders differ, and the figure can depend on the borrower and the property."
                value={a.requiredCover * 100}
                onChange={(v) => set("requiredCover", v / 100)}
                step={5}
              />
            </>
          ) : (
            <Slider label="Selling costs" hint="Agent, legal and other costs of the sale." value={a.saleCost} min={0} max={0.1} step={0.01} show={percent(a.saleCost)} onChange={(v) => set("saleCost", v)} />
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setA(defaultAssumptions(d));
            setResets((n) => n + 1);
          }}
          className="mb-2 min-h-10 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900"
        >
          Reset to the self-reported figures
        </button>
      </details>
      <SavedTests
        d={d}
        a={a}
        onOpen={(x) => {
          setA(x);
          setResets((n) => n + 1);
        }}
      />
      <details className="fold mt-3 max-w-[70ch] text-sm">
        <summary>What this leaves out</summary>
        <ul className="list-disc space-y-1 pb-2 pl-5 text-ink-700">
          <li>Lender fees, tax, empty periods and running costs. The rent here is before costs.</li>
          <li>
            The project&rsquo;s {formatPounds(d.otherCosts)} for fees, finance costs and contingency is in its budget already. Interest or an overrun you add here
            comes on top, so some of it may be counted twice.
          </li>
          <li>Every lender sets its own rules on value, rent and borrower, and may decline.</li>
        </ul>
      </details>

    </section>
  );
}

/** Tests the visitor chose to keep, side by side. Only this browser has them. */
function SavedTests({ d, a, onOpen }: { d: Development; a: Assumptions; onOpen: (a: Assumptions) => void }) {
  const tests = useSavedTests();
  const mine = tests.filter((t) => t.slug === d.slug);
  const [name, setName] = useState("");
  return (
    <details className="fold mt-3 text-sm" data-testid="saved-tests">
      <summary>Save and compare your tests{mine.length > 0 && ` (${mine.length})`}</summary>
      <div className="mt-2 pb-2">
        {mine.length > 0 && (
          <table className="stack mb-5 w-full max-w-3xl text-left">
            <thead>
              <tr className="border-b border-line text-ink-600">
                <th scope="col" className="py-2 pr-4 font-medium">Test</th>
                <th scope="col" className="py-2 pr-4 font-medium">What changes</th>
                <th scope="col" className="py-2 pr-4 font-medium">Margin or shortfall</th>
                <th scope="col" className="py-2 font-medium">
                  <span className="sr-only">Open or remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {mine.map((t) => {
                const { surplus, limitedBy } = sensitivity(d, t.a);
                return (
                  <tr key={t.id} className="border-b border-line">
                    <td data-label="Test" className="py-3 pr-4 font-medium text-ink-900">{t.name}</td>
                    <td data-label="What changes" className="py-3 pr-4 text-ink-700">
                      {[
                        t.a.valueFall ? `Value down ${percent(t.a.valueFall)}` : null,
                        t.a.costOverrun ? `costs up ${percent(t.a.costOverrun)}` : null,
                        t.a.delayMonths ? `${t.a.delayMonths} ${t.a.delayMonths === 1 ? "month" : "months"} late` : null,
                        t.a.interestRate ? `your interest figure ${percent(t.a.interestRate, 1)}` : null,
                      ]
                        .filter(Boolean)
                        .join(", ")
                        .replace(/^./, (c) => c.toUpperCase()) || "Nothing on value, cost or time"}
                    </td>
                    <td data-label="Margin or shortfall" className={cx("num py-3 pr-4 font-semibold", surplus < 0 ? "text-rust-700" : "text-ink-900")}>
                      {surplus < 0 ? `${formatPounds(-surplus)} short` : `+${formatPounds(surplus)}`}
                      {limitedBy === "untested" && <span className="block text-xs font-normal text-ink-600">Rent not tested</span>}
                    </td>
                    <td className="py-3">
                      <span className="flex gap-4">
                        <button type="button" className="min-h-8 underline underline-offset-2" onClick={() => onOpen(t.a)}>
                          Open<span className="sr-only"> {t.name}</span>
                        </button>
                        <button type="button" className="min-h-8 text-ink-600 underline underline-offset-2" onClick={() => removeTest(t.id)}>
                          Remove<span className="sr-only"> {t.name}</span>
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <label htmlFor="test-name" className="block font-medium text-ink-900">
          Name for the numbers showing now
        </label>
        <input id="test-name" className="control mb-2 mt-1 max-w-xs" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <ExplainButton
          variant="secondary"
          missing={saveProblem(tests, d.slug, name)}
          onClick={() => {
            saveTest(d.slug, name, a);
            setName("");
          }}
        >
          Save this test
        </ExplainButton>
        <p className="mt-2 text-xs text-ink-600">Private to you. Kept in this browser only, and the operator never sees it.</p>
      </div>
    </details>
  );
}

function Slider({ label, hint, value, min, max, step, show, onChange }: { label: string; hint?: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink-900">
          {label}
        </label>
        <output htmlFor={id} className="num text-sm font-semibold text-ink-900">
          {show}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-ink-900)]" aria-valuetext={show} />
      {hint && <p className="mt-1 text-xs text-ink-600">{hint}</p>}
    </div>
  );
}

function NumberField({ label, hint, value, onChange, step }: { label: string; hint?: string; value: number; onChange: (v: number) => void; step: number }) {
  const id = useId();
  const [text, setText] = useState(String(Math.round(value * 100) / 100));
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          onChange(Number.isFinite(n) && n > 0 ? n : 0);
        }}
        className="control mt-1 w-40"
      />
      {hint && <p className="mt-1 text-xs text-ink-600">{hint}</p>}
    </div>
  );
}

function Fig({ k, v, note, tone, testid }: { k: string; v: string; note?: string; tone?: "bad"; testid?: string }) {
  return (
    <div className="bg-white p-4" data-testid={testid}>
      <dt className="text-xs text-ink-500">{k}</dt>
      <dd className={cx("num mt-1 text-xl font-semibold", tone === "bad" ? "text-rust-700" : "text-ink-900")}>{v}</dd>
      {note && <dd className="mt-0.5 text-xs text-ink-600">{note}</dd>}
    </div>
  );
}
