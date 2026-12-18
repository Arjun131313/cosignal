"use client";

import Link from "next/link";
import { X } from "lucide-react";
import {
  DEVELOPMENTS,
  OPERATORS,
  averageRating,
  compactPounds,
  developmentsFor,
  disclosureScore,
  onTimeRate,
  operatorBySlug,
  percent,
  sumEvidence,
  verificationLevel,
  type Operator,
} from "@/lib/marketplace";
import { COMPARE_LIMIT, clearSaved, toggleSaved, useSaved } from "./saved-store";
import { DevelopmentCard, OperatorCard } from "./cards";
import { Avatar, Stars } from "./primitives";

import { cx } from "../ui";

type Row = { label: string; get: (o: Operator) => React.ReactNode; best?: (o: Operator) => number };

const ROWS: { group: string; rows: Row[] }[] = [
  {
    group: "Experience",
    rows: [
      { label: "Years in property", get: (o) => o.yearsExperience, best: (o) => o.yearsExperience },
      { label: "Developments completed", get: (o) => o.completed, best: (o) => o.completed },
      { label: "Live developments", get: (o) => o.current },
      { label: "Strategies", get: (o) => o.strategies.join(", ") },
      { label: "Based in", get: (o) => `${o.base.town}, ${o.base.region}` },
    ],
  },
  {
    group: "Track record",
    rows: [
      { label: "Repaid, confirmed by both", get: (o) => compactPounds(o.repaid.both), best: (o) => o.repaid.both },
      { label: "Repaid, independently verified", get: (o) => compactPounds(o.repaid.verified), best: (o) => o.repaid.verified },
      { label: "Repaid, self-reported", get: (o) => compactPounds(o.repaid.self) },
      { label: "Total borrowed", get: (o) => compactPounds(sumEvidence(o.raised)) },
      { label: "Repaid on time", get: (o) => (o.loansDue ? `${o.repaidOnTime} of ${o.loansDue} (${percent(onTimeRate(o)!)})` : "None due yet"), best: (o) => onTimeRate(o) ?? -1 },
      { label: "Late repayments", get: (o) => o.lateRepayments, best: (o) => -o.lateRepayments },
      { label: "Defaults", get: (o) => o.defaults, best: (o) => -o.defaults },
      { label: "Open disputes", get: (o) => o.disputes.open, best: (o) => -o.disputes.open },
      { label: "Repeat investors", get: (o) => `${o.repeatInvestors} of ${o.totalInvestors}`, best: (o) => o.repeatInvestors / Math.max(1, o.totalInvestors) },
    ],
  },
  {
    group: "Checks and reviews",
    rows: [
      { label: "Verification", get: (o) => verificationLevel(o) },
      { label: "Charges shown here", get: (o) => `${o.chargesRecorded} of ${o.chargesRegistered}`, best: (o) => disclosureScore(o) ?? 0 },
      { label: "Average review", get: (o) => <Stars value={averageRating(o)} count={o.reviews.length} size={12} />, best: (o) => averageRating(o) ?? 0 },
    ],
  },
];

export function CompareView() {
  const slugs = useSaved().compare;
  const ops = slugs.map(operatorBySlug).filter(Boolean) as Operator[];
  if (ops.length === 0) {
    return (
      <div>
        <p className="rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-6 text-ink-700">
          Pick up to {COMPARE_LIMIT} operators to compare side by side. Press <strong>Compare</strong> on any operator.
        </p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {OPERATORS.slice(0, 6).map((o) => (
            <li key={o.slug}>
              <OperatorCard o={o} />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white" role="region" aria-label="Comparison table" tabIndex={0}>
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">Operators compared side by side. The strongest figure in each row is highlighted.</caption>
        <thead>
          <tr className="border-b border-line">
            <th className="w-56 p-4 text-left align-bottom">
              <button type="button" onClick={() => clearSaved("compare")} className="text-sm font-medium text-brick-600 hover:underline">
                Clear comparison
              </button>
            </th>
            {ops.map((o) => (
              <th key={o.slug} scope="col" className="p-4 text-left align-bottom font-normal">
                <div className="flex items-start justify-between gap-2">
                  <Avatar operator={o} size={48} />
                  <button type="button" onClick={() => toggleSaved("compare", o.slug)} aria-label={`Remove ${o.company}`} className="rounded-full p-1 text-ink-500 hover:bg-ink-100">
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <Link href={`/marketplace/operators/${o.slug}`} className="mt-2 block font-semibold text-ink-900 hover:underline">
                  {o.company}
                </Link>
                <span className="text-ink-600">{o.lead.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        {ROWS.map((g) => (
          <tbody key={g.group}>
            <tr className="bg-paper">
              <th colSpan={ops.length + 1} scope="colgroup" className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">
                {g.group}
              </th>
            </tr>
            {g.rows.map((r) => {
              const top = r.best && ops.length > 1 ? Math.max(...ops.map(r.best)) : null;
              const ties = top !== null ? ops.filter((o) => r.best!(o) === top).length : 0;
              return (
                <tr key={r.label} className="border-t border-line">
                  <th scope="row" className="px-4 py-3 text-left font-normal text-ink-600">
                    {r.label}
                  </th>
                  {ops.map((o) => {
                    const best = top !== null && ties < ops.length && r.best!(o) === top;
                    return (
                      <td key={o.slug} className={cx("num px-4 py-3 text-ink-900", best && "bg-signal-50 font-semibold text-signal-700")}>
                        {r.get(o)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function SavedView() {
  const s = useSaved();
  const ops = s.operators.map(operatorBySlug).filter(Boolean) as Operator[];
  const devs = DEVELOPMENTS.filter((d) => s.developments.includes(d.slug));
  return (
    <div className="space-y-12">
      <section aria-labelledby="h-saved-ops">
        <h2 id="h-saved-ops" className="mb-4 font-display text-2xl text-ink-900">
          Saved operators <span className="num text-ink-400">{ops.length}</span>
        </h2>
        {ops.length === 0 ? (
          <Empty text="Save an operator to follow their track record." href="/marketplace?tab=operators" cta="Browse operators" />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {ops.map((o) => (
              <li key={o.slug}>
                <OperatorCard o={o} />
                <p className="mt-2 text-xs text-ink-500">{developmentsFor(o.slug).filter((d) => d.status === "Open to introductions").length} open to introductions</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="h-saved-devs">
        <h2 id="h-saved-devs" className="mb-4 font-display text-2xl text-ink-900">
          Favourite developments <span className="num text-ink-400">{devs.length}</span>
        </h2>
        {devs.length === 0 ? (
          <Empty text="Favourite a development to keep an eye on its updates." href="/marketplace" cta="Browse developments" />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {devs.map((d) => (
              <li key={d.slug}>
                <DevelopmentCard d={d} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-ink-500">Saved items are kept in this browser only and are never sent to us.</p>
    </div>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-6">
      <p className="text-ink-700">{text}</p>
      <Link href={href} className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white">
        {cta}
      </Link>
    </div>
  );
}

