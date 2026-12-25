"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import {
  DEVELOPMENTS,
  OPERATORS,
  averageRating,
  breakEvenFall,
  compactPounds,
  developmentBySlug,
  fundingLedger,
  loanToCost,
  loanToGdv,
  onTimeRate,
  operatorBySlug,
  operatorShare,
  percent,
  placeLabel,
  ratioPercent,
  verificationLevel,
  type Development,
  type Operator,
} from "@/lib/marketplace";
import { formatPounds } from "@/lib/format";
import { COMPARE_LIMIT, setSaved, useSaved } from "./saved-store";
import type { CompareKind } from "./actions";
import { Photo, Portrait } from "./primitives";
import { cx } from "../ui";

/** Every cell is plain text, so "only what differs" compares exactly what is on screen. Rows marked `always` carry late, default and dispute history and are never filtered out. */
type Rows<T> = { group: string; rows: { label: string; get: (x: T) => string; always?: boolean }[] }[];

const OPERATOR_ROWS: Rows<Operator> = [
  {
    group: "Experience",
    rows: [
      { label: "Years in property, self-reported", get: (o) => String(o.yearsExperience) },
      { label: "Developments completed", get: (o) => String(o.completed) },
      { label: "Live developments", get: (o) => String(o.current) },
      { label: "Strategies", get: (o) => o.strategies.join(", ") },
      { label: "Based in", get: (o) => `${o.base.town}, ${o.base.region}` },
    ],
  },
  {
    group: "Track record",
    rows: [
      { label: "Repaid, confirmed by both", get: (o) => compactPounds(o.repaid.both) },
      { label: "Repaid, independently verified", get: (o) => compactPounds(o.repaid.verified) },
      { label: "Repaid, self-reported", get: (o) => compactPounds(o.repaid.self) },
      { label: "Borrowed, confirmed by both", get: (o) => compactPounds(o.raised.both) },
      { label: "Borrowed, independently verified", get: (o) => compactPounds(o.raised.verified) },
      { label: "Borrowed, self-reported", get: (o) => compactPounds(o.raised.self) },
      { label: "Repaid on time", get: (o) => (o.loansDue ? `${o.repaidOnTime} of ${o.loansDue} loans (${percent(onTimeRate(o)!)})` : "None due yet") },
      { label: "Late repayments", get: (o) => String(o.lateRepayments), always: true },
      { label: "Defaults", get: (o) => String(o.defaults), always: true },
      { label: "Open disputes", get: (o) => String(o.disputes.open), always: true },
      { label: "Repeat investors", get: (o) => `${o.repeatInvestors} of ${o.totalInvestors}` },
    ],
  },
  {
    group: "Checks and reviews",
    rows: [
      { label: "Checks", get: (o) => verificationLevel(o) },
      { label: "Registered charges shown here", get: (o) => `${o.chargesRecorded} of ${o.chargesRegistered}`, always: true },
      { label: "Average review", get: (o) => (o.reviews.length ? `${averageRating(o)!.toFixed(1)} of 5, from ${o.reviews.length}` : "No reviews yet") },
    ],
  },
];

const operatorOf = (d: Development) => operatorBySlug(d.operatorSlug)!;
const seeking = (d: Development) => {
  const l = fundingLedger(d);
  return l.stillSought === null ? "Nothing" : formatPounds(l.stillSought);
};

const DEVELOPMENT_ROWS: Rows<Development> = [
  {
    group: "The project",
    rows: [
      { label: "Location", get: (d) => placeLabel(d.place) },
      { label: "Strategy", get: (d) => d.strategy },
      { label: "Stage", get: (d) => d.stage },
      { label: "Status", get: (d) => d.status },
    ],
  },
  {
    group: "The money",
    rows: [
      { label: "Total borrowed or needed", get: (d) => formatPounds(d.fundingRequired) },
      { label: "Still sought", get: seeking },
      { label: "Smallest loan", get: (d) => formatPounds(d.minimumParticipation) },
      { label: "Duration", get: (d) => `${d.durationMonths} months` },
      { label: "All borrowing, share of cost", get: (d) => ratioPercent(loanToCost(d)) },
      { label: "All borrowing, share of end value", get: (d) => ratioPercent(loanToGdv(d)) },
      { label: "Operator’s own money, share of cost", get: (d) => percent(operatorShare(d)) },
    ],
  },
  {
    group: "Risk and repayment",
    rows: [
      { label: "Security offered", get: (d) => d.security },
      { label: "Borrowing repaid first", get: (d) => (d.existingBorrowing ? formatPounds(d.existingBorrowing) : "None") },
      { label: "Plans to repay by", get: (d) => d.exit.route },
      { label: "Fall in end value before the capital is short, not counting interest", get: (d) => (breakEvenFall(d) > 0 ? percent(Math.floor(breakEvenFall(d) * 100) / 100) : "Short even as planned") },
      { label: "Documents independently verified", get: (d) => `${d.documents.filter((x) => x.evidence === "verified").length} of ${d.documents.length}` },
    ],
  },
  {
    group: "Who runs it",
    rows: [
      { label: "Operator", get: (d) => operatorOf(d).company },
      { label: "Repaid on time", get: (d) => (operatorOf(d).loansDue ? `${operatorOf(d).repaidOnTime} of ${operatorOf(d).loansDue} loans` : "None due yet") },
      { label: "Late repayments", get: (d) => String(operatorOf(d).lateRepayments), always: true },
      { label: "Defaults", get: (d) => String(operatorOf(d).defaults), always: true },
      { label: "Open disputes", get: (d) => String(operatorOf(d).disputes.open), always: true },
      { label: "Registered charges shown here", get: (d) => `${operatorOf(d).chargesRecorded} of ${operatorOf(d).chargesRegistered}`, always: true },
      { label: "Checks", get: (d) => verificationLevel(operatorOf(d)) },
    ],
  },
];

function faceOf(slug: string) {
  const d = developmentBySlug(slug);
  return <span className="mb-3 block size-16 overflow-hidden rounded-xl bg-paper-2 sm:size-20">{d ? <Photo stem={d.photos[0]} alt="" /> : <Portrait slug={slug} className="h-full w-full" />}</span>;
}

type Choice = { slug: string; name: string; note: string };

/** The comparison, from the address when it came from a shared link, otherwise from this browser. */
export function CompareView() {
  const params = useSearchParams();
  const router = useRouter();
  const saved = useSaved();
  const kind: CompareKind = params.get("show") === "developments" ? "developments" : "operators";
  const key = kind === "operators" ? "compare" : "compareDevs";
  const known = (slug: string) => (kind === "operators" ? operatorBySlug(slug) : developmentBySlug(slug));
  const shared = params.get("ids");
  const slugs = Array.from(new Set((shared ? shared.split(",") : saved[key]).filter(known))).slice(0, COMPARE_LIMIT);
  const home = `/marketplace/compare${kind === "developments" ? "?show=developments" : ""}`;
  const change = (next: string[]) => {
    setSaved(key, next);
    if (shared) router.replace(home, { scroll: false });
  };
  return (
    <>
      <nav aria-label="What to compare" className="flex w-fit rounded-lg bg-paper-2 p-1 text-sm">
        {(["operators", "developments"] as const).map((k) => (
          <Link
            key={k}
            href={k === "operators" ? "/marketplace/compare" : "/marketplace/compare?show=developments"}
            aria-current={kind === k ? "page" : undefined}
            className={cx("rounded-md px-4 py-1.5 font-semibold capitalize", kind === k ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900")}
          >
            {k}
          </Link>
        ))}
      </nav>
      {shared && <p className="mt-4 text-sm text-ink-700">This comparison came from a link. Changing it replaces the one saved in this browser.</p>}
      {kind === "operators" ? (
        <Table
          key="operators"
          kind={kind}
          items={slugs.map((x) => operatorBySlug(x)!)}
          all={OPERATORS.map((o) => ({ slug: o.slug, name: o.company, note: o.lead.name }))}
          rows={OPERATOR_ROWS}
          change={change}
        />
      ) : (
        <Table
          key="developments"
          kind={kind}
          items={slugs.map((x) => developmentBySlug(x)!)}
          all={DEVELOPMENTS.map((d) => ({ slug: d.slug, name: d.title, note: placeLabel(d.place) }))}
          rows={DEVELOPMENT_ROWS}
          change={change}
        />
      )}
    </>
  );
}

function Table<T extends { slug: string }>({ kind, items, all, rows, change }: { kind: CompareKind; items: T[]; all: Choice[]; rows: Rows<T>; change: (slugs: string[]) => void }) {
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const slugs = items.map((i) => i.slug);
  const one = kind === "operators" ? "operator" : "development";
  const others = all.filter((c) => !slugs.includes(c.slug));
  const about = (slug: string) => all.find((c) => c.slug === slug)!;
  const slots = Math.min(COMPARE_LIMIT - items.length, items.length === 0 ? 2 : 1);
  const link = `/marketplace/compare?${kind === "developments" ? "show=developments&" : ""}ids=${slugs.join(",")}`;
  const shown = rows
    .map((g) => ({ ...g, rows: g.rows.filter((r) => !onlyDifferent || r.always || items.length < 2 || new Set(items.map(r.get)).size > 1) }))
    .filter((g) => g.rows.length > 0);

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(link, window.location.origin).href);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  return (
    <div className="mt-5">
      {items.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <label className="flex min-h-9 items-center gap-2 text-ink-900">
            <input type="checkbox" checked={onlyDifferent} onChange={(e) => setOnlyDifferent(e.target.checked)} className="accent-[var(--color-ink-900)]" />
            Show only what differs, plus any problems
          </label>
          <button type="button" onClick={copy} className="min-h-9 font-medium text-ink-900 underline underline-offset-2">
            Copy a link to this
          </button>
          <button type="button" onClick={() => change([])} className="min-h-9 text-ink-600 underline underline-offset-2 hover:text-ink-900">
            Clear comparison
          </button>
          <span role="status" className="text-ink-700">
            {copied === "yes" && "Link copied"}
            {copied === "no" && (
              <>
                Your browser blocked copying. The address is <span className="break-all">{link}</span>
              </>
            )}
          </span>
        </div>
      )}
      <div className="compare relative overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white" role="region" aria-label="Comparison table" tabIndex={0}>
        <table className="w-full text-sm" style={{ "--wide": `${9 + (items.length + slots) * 10}rem`, "--n": Math.max(items.length, 1) } as React.CSSProperties}>
          <caption className="sr-only">{kind === "operators" ? "Operators" : "Developments"} compared side by side</caption>
          <thead>
            <tr className="border-b border-line">
              <th data-corner className="sticky left-0 z-10 w-36 bg-white p-3 text-left align-bottom text-sm font-normal text-ink-600 sm:w-56 sm:p-4">{items.length === 0 && `Choose up to ${COMPARE_LIMIT}`}</th>
              {items.map(({ slug }) => (
                <th key={slug} scope="col" className="min-w-40 p-3 text-left align-bottom font-normal sm:p-4">
                  {faceOf(slug)}
                  <span className="flex items-start justify-between gap-2">
                    <Link href={`/marketplace/${kind}/${slug}`} className="font-semibold text-ink-900 hover:underline">
                      {about(slug).name}
                    </Link>
                    <button type="button" onClick={() => change(slugs.filter((x) => x !== slug))} aria-label={`Remove ${about(slug).name}`} className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-ink-100">
                      <X size={16} aria-hidden="true" />
                    </button>
                  </span>
                  <span className="block text-ink-600">{about(slug).note}</span>
                </th>
              ))}
              {Array.from({ length: slots }, (_, n) => (
                <th data-slot key={`slot-${items.length + n}`} scope="col" className="w-52 min-w-40 p-3 text-left align-bottom font-normal sm:p-4">
                  <label className="block text-sm font-medium text-ink-900">
                    Add {one}
                    <select className="control mt-1" value="" onChange={(e) => e.target.value && change([...slugs, e.target.value])}>
                      <option value="">Choose one</option>
                      {others.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </th>
              ))}
            </tr>
          </thead>
          {items.length > 0 &&
            shown.map((g) => (
              <tbody key={g.group}>
                <tr className="bg-paper">
                  <th colSpan={items.length + slots + 1} scope="colgroup" className="px-3 py-2 text-left text-xs font-semibold text-ink-600 sm:px-4">
                    {g.group}
                  </th>
                </tr>
                {g.rows.map((r) => (
                  <tr key={r.label} className="border-t border-line">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-3 text-left font-normal text-ink-600 sm:px-4">
                      {r.label}
                    </th>
                    {items.map((x) => (
                      <td key={x.slug} className="num px-3 py-3 text-ink-900 sm:px-4">
                        {r.get(x)}
                      </td>
                    ))}
                    {Array.from({ length: slots }, (_, n) => (
                      <td data-slot key={n} />
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
        </table>
      </div>
      {onlyDifferent && items.length > 1 && shown.length === 0 && <p className="mt-3 text-sm text-ink-700">Nothing here differs.</p>}
    </div>
  );
}
