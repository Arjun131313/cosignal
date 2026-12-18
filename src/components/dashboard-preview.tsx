import { EXAMPLE_AS_OF, EXAMPLE_LOANS, maturities, repaidByYear, trackRecord } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { BasisLegend, RepaidByYearChart } from "./charts";
import { MaturityCalendar } from "./track-record";

/**
 * A framed preview of the operator's repayment dashboard (planned), drawn
 * from the same fictional data as the sample profile.
 */
export function DashboardPreview() {
  const confirmed = trackRecord(EXAMPLE_LOANS, ["both", "verified"]);
  const all = trackRecord(EXAMPLE_LOANS);
  const next = maturities(EXAMPLE_LOANS)[0];
  const figures = [
    { label: "Repaid on time, confirmed by both", value: `${confirmed.onTime} of ${confirmed.closed}` },
    { label: "Capital not yet due", value: formatPounds(all.outstandingPounds) },
    { label: "Next repayment due", value: next ? formatDate(next.due) : "None" },
  ];
  return (
    <figure className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper-2 shadow-[0_1px_0_rgba(18,25,38,0.04),0_12px_32px_-16px_rgba(18,25,38,0.18)]">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5 text-xs text-ink-500">
        <span className="font-semibold text-ink-700">Repayment dashboard</span>
        <span>Preview of a planned feature. Fictional data, as at {formatDate(EXAMPLE_AS_OF)}.</span>
      </figcaption>
      <div className="grid gap-3 p-3 sm:p-4">
        <dl className="grid gap-3 sm:grid-cols-3">
          {figures.map((f) => (
            <div key={f.label} className="rounded-lg border border-line bg-white px-4 py-3">
              <dt className="text-xs text-ink-500">{f.label}</dt>
              <dd className="num mt-1 text-lg font-semibold text-ink-900">{f.value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
          <div className="rounded-lg border border-line bg-white p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink-900">Capital repaid each year</p>
              <BasisLegend />
            </div>
            <RepaidByYearChart data={repaidByYear(EXAMPLE_LOANS)} height={180} />
          </div>
          <div className="[&>div]:h-full">
            <MaturityCalendar loans={EXAMPLE_LOANS} />
          </div>
        </div>
      </div>
    </figure>
  );
}
