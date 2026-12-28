import { Check } from "lucide-react";
import { INVESTOR_CHECKS } from "@/lib/benefits";

/** What an operator is told about an investor, and what they are never shown. A made-up person. */
const SEEN = [
  ["Approved member", "Yes"],
  ["Looks for", "Refurbishment"],
  ["Areas", "East Midlands"],
  ["Loan length", "6 to 12 months"],
] as const;
/** Each with the width of the bar that covers it. */
const HIDDEN = [
  ["Balances", "w-20"],
  ["Bank statements", "w-28"],
  ["Account details", "w-24"],
  ["Documents", "w-16"],
] as const;

export function InvestorChecks() {
  return (
    <div className="mt-10 grid gap-x-16 gap-y-10 lg:mt-14 lg:grid-cols-[1.5fr_1fr] lg:items-start">
      <dl className="divide-y divide-line border-y border-line">
        {INVESTOR_CHECKS.map((g) => (
          <div key={g.t} className="grid gap-x-8 gap-y-2.5 py-5 sm:grid-cols-[11rem_1fr]">
            <dt className="font-display text-lg text-ink-900">{g.t}</dt>
            <dd>
              <ul className="grid gap-x-8 gap-y-2 min-[24rem]:grid-cols-2">
                {g.items.map((i) => (
                  <li key={i} className="flex gap-2.5 text-ink-700">
                    <Check size={18} strokeWidth={2.25} aria-hidden="true" className="mt-1 shrink-0 text-teal-600" />
                    {i}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
      <figure>
        <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-window)] sm:p-7">
          <h3 className="font-display text-lg text-ink-900">What an operator can see</h3>
          <dl className="mt-3 grid gap-2.5">
            {SEEN.map(([t, d]) => (
              <div key={t} className="flex justify-between gap-6">
                <dt className="text-ink-600">{t}</dt>
                <dd className="text-right font-semibold text-ink-900">{d}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 border-t border-line pt-5 font-display text-lg text-ink-900">What they never see</h3>
          <ul className="mt-3 grid gap-2.5">
            {HIDDEN.map(([t, w]) => (
              <li key={t} className="flex items-center justify-between gap-6 text-ink-600">
                {t}
                <span aria-hidden="true" className={`h-4 rounded-[3px] bg-ink-900 ${w}`} />
              </li>
            ))}
          </ul>
        </div>
        <figcaption className="mt-3 text-sm text-ink-600">A made-up investor who chose to show this. Their name appears only once an introduction is accepted.</figcaption>
      </figure>
    </div>
  );
}
