"use client";

import { useState } from "react";
import type { ExampleLoan } from "@/lib/demo-data";
import { LOAN_VIEWS, type LoanView } from "@/lib/marketplace";
import { LoanHistoryTable } from "../track-record";
import { cx } from "../ui";

/** The loans behind each headline figure. Investors are never named and dates show the month only. */
export function LoanBreakdown({ loans }: { loans: readonly ExampleLoan[] }) {
  const [view, setView] = useState<LoanView>("due");
  const v = LOAN_VIEWS[view];
  // Anything late comes first, so the short list never hides it.
  const all = loans.filter(v.keep).sort((a, b) => Number(b.outcome === "repaid_late") - Number(a.outcome === "repaid_late"));
  const [every, setEvery] = useState(false);
  const shown = every ? all : all.slice(0, 5);
  return (
    <section aria-labelledby="h-behind" id="loans" className="mt-8 scroll-mt-32" data-testid="loan-breakdown">
      <h3 id="h-behind" className="font-semibold text-ink-900">
        The loans behind these figures
      </h3>
      <div role="group" aria-label="Which loans" className="mt-3 flex flex-wrap gap-2">
        {(Object.keys(LOAN_VIEWS) as LoanView[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={view === k}
            onClick={() => setView(k)}
            className={cx("min-h-9 rounded-lg border px-3 text-sm font-medium", view === k ? "border-ink-900 bg-ink-900 text-white" : "border-line text-ink-700 hover:border-ink-300")}
          >
            {LOAN_VIEWS[k].label} <span className="num">{loans.filter(LOAN_VIEWS[k].keep).length}</span>
          </button>
        ))}
      </div>
      <p className="mb-2 mt-3 max-w-[70ch] text-sm text-ink-700" aria-live="polite">
        {v.explain}
      </p>
      {shown.length ? <LoanHistoryTable loans={shown} monthOnly /> : <p className="border-y border-line py-4 text-sm text-ink-700">None.</p>}
      {all.length > 5 && (
        <button type="button" onClick={() => setEvery((x) => !x)} className="mt-3 min-h-9 text-sm font-medium text-ink-900 underline underline-offset-2">
          {every ? "Show fewer" : `Show all ${all.length}`}
        </button>
      )}
    </section>
  );
}
