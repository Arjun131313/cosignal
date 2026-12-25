"use client";

import { useState } from "react";
import { formatPounds } from "@/lib/format";
import { EXPOSURE_VIEWS, exposure, type ExposureView } from "@/lib/follow-up";
import { cx } from "@/components/ui";

/** How the capital still lent is spread. It counts; it does not say whether the spread is right. */
export function Exposure() {
  const [by, setBy] = useState<ExposureView>("operator");
  const rows = exposure(by);
  return (
    <div data-testid="exposure">
      <div role="group" aria-label="Split by" className="flex flex-wrap gap-2">
        {(Object.keys(EXPOSURE_VIEWS) as ExposureView[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={by === k}
            onClick={() => setBy(k)}
            className={cx("min-h-9 rounded-lg border px-3 text-sm font-medium", by === k ? "border-ink-900 bg-ink-900 text-white" : "border-line text-ink-700 hover:border-ink-300")}
          >
            {EXPOSURE_VIEWS[k].label}
          </button>
        ))}
      </div>
      <ul className="mt-4 space-y-3 text-sm" aria-live="polite">
        {rows.map((r) => (
          <li key={r.name}>
            <p className="flex items-baseline justify-between gap-4">
              <span className="text-ink-900">{r.name}</span>
              <span className="num shrink-0 text-ink-900">
                {formatPounds(r.amount)} <span className="text-ink-600">{Math.round(r.share * 100)}%</span>
              </span>
            </p>
            <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-ink-100">
              <span className="block h-full rounded-full bg-ink-700" style={{ width: `${r.share * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-ink-600">Capital still lent, repaid loans left out. If one of these goes wrong, that share is what you could lose. How much is too much is for you and your adviser.</p>
    </div>
  );
}
