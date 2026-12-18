"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { investorsMatching } from "@/lib/marketplace/investors";
import { draftDownside, draftFunding, draftProblems, draftTotalCost, EMPTY_DRAFT, EXAMPLE_DRAFT, type ListingDraft } from "@/lib/marketplace/listing-draft";
import { percent } from "@/lib/marketplace/filters";
import { PROPERTY_TYPES, REGIONS, SECURITY, STAGES, STRATEGIES, type Region, type Strategy } from "@/lib/marketplace/types";
import { resetListings, setListings, useListings } from "./listing-store";

const TODAY = "2026-12-18";
const input = "h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-[0.95rem]";
const label = "grid min-w-0 gap-1.5 text-sm font-medium text-ink-900";

function upd(patch: Partial<ListingDraft>) {
  setListings((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
}

function Money({ name, k, hint }: { name: string; k: keyof ListingDraft; hint?: string }) {
  const { draft } = useListings();
  return (
    <label className={label}>
      {name}
      <input type="number" min={0} step={5000} inputMode="numeric" className={input} value={draft[k] as number} onChange={(e) => upd({ [k]: Math.max(0, Number(e.target.value) || 0) })} />
      {hint && <span className="text-xs font-normal text-ink-500">{hint}</span>}
    </label>
  );
}

function Select<T extends string>({ name, value, options, onChange, placeholder }: { name: string; value: T | ""; options: readonly T[]; onChange: (v: T) => void; placeholder?: string }) {
  return (
    <label className={label}>
      {name}
      <select className={input} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ListingForm() {
  const { draft: d, submitted } = useListings();
  const problems = draftProblems(d);
  const funding = draftFunding(d);
  const down = draftDownside(d);
  const fits = d.strategy && d.region ? investorsMatching({ strategy: d.strategy as Strategy, region: d.region as Region, durationMonths: d.durationMonths }) : [];
  const submit = () =>
    setListings((s) => ({
      draft: EMPTY_DRAFT,
      submitted: [{ ref: `DEV-${String(s.submitted.length + 1).padStart(3, "0")}`, submittedOn: TODAY, draft: s.draft }, ...s.submitted],
    }));

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form className="grid min-w-0 gap-6" onSubmit={(e) => e.preventDefault()} aria-label="Development listing">
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Demonstration: a fictional example is filled in. The listing stays in this browser and is never published. Every figure you enter is shown as
          self-reported until documents are checked.
        </p>
        <fieldset className="grid gap-4">
          <legend className="mb-2 font-display text-xl text-ink-900">The project</legend>
          <label className={label}>
            Title
            <input className={input} value={d.title} onChange={(e) => upd({ title: e.target.value })} />
          </label>
          <label className={label}>
            Short description
            <textarea rows={3} className="w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2 text-[0.95rem]" value={d.summary} onChange={(e) => upd({ summary: e.target.value })} />
            <span className="text-xs font-normal text-ink-500">No rates, returns or guarantees: terms are agreed privately between you and each investor.</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="Strategy" value={d.strategy} options={STRATEGIES} onChange={(v) => upd({ strategy: v })} placeholder="Choose one" />
            <Select name="Property type" value={d.propertyType} options={PROPERTY_TYPES} onChange={(v) => upd({ propertyType: v })} placeholder="Choose one" />
            <Select name="Stage" value={d.stage} options={STAGES} onChange={(v) => upd({ stage: v })} />
            <label className={label}>
              Town
              <input className={input} value={d.town} onChange={(e) => upd({ town: e.target.value })} />
              <span className="text-xs font-normal text-ink-500">Street names are never shown.</span>
            </label>
            <Select name="Region" value={d.region} options={REGIONS} onChange={(v) => upd({ region: v })} placeholder="Choose one" />
          </div>
        </fieldset>

        <fieldset className="grid gap-4">
          <legend className="mb-2 font-display text-xl text-ink-900">Costs and value</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Money name="Purchase price (£)" k="purchasePrice" />
            <Money name="Works budget (£)" k="refurbBudget" />
            <Money name="Fees, finance and contingency (£)" k="otherCosts" />
            <Money name="Expected finished value (£)" k="gdv" hint="Your estimate until a valuation is on file." />
            <Money name="Your own money in the project (£)" k="operatorContribution" />
            <Money name="Existing borrowing on the property (£)" k="existingBorrowing" hint="Usually repaid before private capital; this depends on the charges and agreements." />
          </div>
        </fieldset>

        <fieldset className="grid gap-4">
          <legend className="mb-2 font-display text-xl text-ink-900">What you are looking for</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Money name="Smallest loan considered (£)" k="minimumParticipation" />
            <label className={label}>
              Loan length (months)
              <input type="number" min={3} max={36} className={input} value={d.durationMonths} onChange={(e) => upd({ durationMonths: Number(e.target.value) || 0 })} />
            </label>
            <Select name="Security offered" value={d.security} options={SECURITY} onChange={(v) => upd({ security: v })} />
            <Select name="How investors are repaid" value={d.exitRoute} options={["Refinance", "Sale"] as const} onChange={(v) => upd({ exitRoute: v })} />
            {d.exitRoute === "Refinance" && (
              <label className={label}>
                Refinance loan to value (%)
                <input
                  type="number"
                  min={50}
                  max={80}
                  className={input}
                  value={Math.round(d.refinanceLtv * 100)}
                  onChange={(e) => upd({ refinanceLtv: (Number(e.target.value) || 0) / 100 })}
                />
              </label>
            )}
          </div>
        </fieldset>

        {problems.length > 0 && (
          <ul className="grid gap-1 rounded-xl border border-line bg-paper p-4 text-sm text-ink-700" data-testid="draft-problems" aria-label="Still to fix">
            {problems.map((p) => (
              <li key={p.field + p.message}>{p.message}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => upd(EXAMPLE_DRAFT)}>
              Fill in the example
            </button>
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => upd(EMPTY_DRAFT)}>
              Clear the form
            </button>
          </div>
          <ExplainButton onClick={submit} missing={problems.length ? `Fix ${problems.length === 1 ? "the item" : `the ${problems.length} items`} listed above first.` : null}>
            Send for staff review (simulated)
          </ExplainButton>
        </div>
      </form>

      <aside className="grid min-w-0 content-start gap-4 lg:sticky lg:top-24" aria-label="Live preview">
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5" data-testid="draft-preview">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brick-600">Preview · self-reported</p>
          <p className="mt-1 font-semibold text-ink-900">{d.title || "Untitled draft"}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-500">Total cost</dt>
            <dd className="num text-right">{formatPounds(draftTotalCost(d))}</dd>
            <dt className="text-ink-500">Funding sought</dt>
            <dd className="num text-right font-semibold" data-testid="draft-funding">
              {formatPounds(funding)}
            </dd>
            <dt className="text-ink-500">Loan to finished value</dt>
            <dd className="num text-right">{d.gdv > 0 ? percent((d.existingBorrowing + funding) / d.gdv) : "–"}</dd>
            <dt className="text-ink-500">Your own money</dt>
            <dd className="num text-right">{draftTotalCost(d) > 0 ? percent(d.operatorContribution / draftTotalCost(d)) : "–"}</dd>
          </dl>
          <p className="mt-2 text-xs text-ink-500">Funding sought is worked out from your costs, never typed in.</p>
          <p className="mt-1 text-xs text-ink-500">Capital at risk. Terms are agreed privately and are never guaranteed. Investors should get independent advice.</p>
        </div>
        {down && (
          <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
            <p className="font-semibold text-ink-900">If the finished value falls</p>
            <div className="relative mt-2 overflow-x-auto" role="region" aria-label="Downside table" tabIndex={0}>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-500">
                  <tr>
                    <th className="py-1 font-medium">Fall</th>
                    <th className="py-1 text-right font-medium">Left after repaying principal</th>
                  </tr>
                </thead>
                <tbody>
                  {down.rows.map((r) => (
                    <tr key={r.fall} className="border-t border-line">
                      <td className="py-1.5">{r.fall === 0 ? "As planned" : `−${percent(r.fall)}`}</td>
                      <td className={cx("num py-1.5 text-right", r.surplus < 0 ? "font-semibold text-rust-700" : "text-ink-900")}>
                        {r.surplus < 0 ? `−${formatPounds(-r.surplus)}` : `+${formatPounds(r.surplus)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-ink-500" data-testid="draft-break-even">
              {down.breakEven > 0
                ? `On these self-reported figures, the exit would cover principal if the value fell by up to ${percent(down.breakEven)}.`
                : "At these figures the exit would not repay all private capital even as planned."}{" "}
              Principal only: interest, fees and delays are left out. Not a forecast.
            </p>
          </div>
        )}
        <div className="rounded-[var(--radius-card)] border border-line bg-paper p-5 text-sm" data-testid="draft-fits">
          <p className="font-semibold text-ink-900">Investors whose preferences fit</p>
          <p className="mt-1 text-ink-700">
            {d.strategy && d.region
              ? `${fits.length} fictional ${fits.length === 1 ? "profile" : "profiles"} looking for ${d.strategy} in ${d.region} over ${d.durationMonths} months.`
              : "Choose a strategy and region to see how many fictional investors are looking for this."}
          </p>
          <Link
            href={`/marketplace/investors${d.strategy && d.region ? `?strategy=${encodeURIComponent(d.strategy)}&region=${encodeURIComponent(d.region)}&months=${d.durationMonths}` : ""}`}
            className="mt-2 inline-block font-semibold text-ink-900 underline underline-offset-2"
          >
            Browse investor profiles
          </Link>
        </div>
      </aside>

      <section className="lg:col-span-2" aria-labelledby="h-mine">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="h-mine" className="font-display text-xl text-ink-900">
            Your listings
          </h2>
          {submitted.length > 0 && (
            <button type="button" onClick={resetListings} className="inline-flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-900">
              <RotateCcw size={12} aria-hidden="true" /> Start again
            </button>
          )}
        </div>
        {submitted.length === 0 ? (
          <p className="mt-2 text-sm text-ink-700">Nothing sent yet. Listings you send appear here while staff review them.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white text-sm" data-testid="my-listings">
            {submitted.map((x) => (
              <li key={x.ref} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-semibold text-ink-900">{x.draft.title}</span>
                  <span className="block text-xs text-ink-500">
                    {x.ref} · sent {formatDate(x.submittedOn)} · seeking {formatPounds(draftFunding(x.draft))} (self-reported)
                  </span>
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">In staff review (simulated)</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-ink-500">
          In the live service staff would confirm that title, valuation and planning documents are on file before a listing goes up. That is not an assessment of the project or its risk. Listings are shown to members in
          demonstration mode only until we have written specialist regulatory advice.
        </p>
      </section>
    </div>
  );
}
