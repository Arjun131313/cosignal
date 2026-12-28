"use client";

import Link from "next/link";
import { CATEGORIES, EMPTY_FILTERS, REGIONS, STRATEGIES, categoryHref, countResults, facetCounts, filterParams, type Filters } from "@/lib/marketplace";

const open = (f: Partial<Filters>) => `/marketplace?${filterParams({ ...EMPTY_FILTERS, ...f })}`;

/** Ways in by what is on the record. Each one is an ordinary filter, never a recommendation. */
const RECORD: [string, Partial<Filters>][] = [
  ["Every loan due repaid on time", { repayment: "all-on-time" }],
  ["No defaults recorded", { repayment: "no-defaults" }],
  ["All checks passed (simulated)", { verification: "fully" }],
  ["Ten years or more (self-reported)", { minYears: 10 }],
];

const TOOLS = [
  { href: "/marketplace?view=map", label: "Search on the map" },
  { href: "/marketplace/compare", label: "Compare side by side" },
  { href: "/marketplace/saved", label: "Your shortlist" },
  { href: "/marketplace/investors", label: "Example investors" },
];

/** What the Browse button opens: every way into the marketplace, with how many operators each one leads to. */
export default function BrowsePanel({ onGo }: { onGo: () => void }) {
  const kinds = facetCounts(EMPTY_FILTERS, "operators", "strategies", STRATEGIES);
  const areas = facetCounts(EMPTY_FILTERS, "operators", "regions", REGIONS);
  const recent = CATEGORIES.find((c) => c.key === "recent")!;
  return (
    <div className="wrap grid grid-cols-[1.15fr_1.15fr_1.25fr_0.9fr] gap-x-10 py-7">
      <Column title="Kind of project">
        {STRATEGIES.filter((s) => kinds[s]).map((s) => (
          <Row key={s} href={open({ strategies: [s] })} label={s} n={kinds[s]} onGo={onGo} />
        ))}
      </Column>
      <Column title="Area">
        {REGIONS.filter((r) => areas[r]).map((r) => (
          <Row key={r} href={open({ regions: [r] })} label={r} n={areas[r]} onGo={onGo} />
        ))}
      </Column>
      <Column title="What is on the record">
        {RECORD.map(([label, f]) => (
          <Row key={label} href={open(f)} label={label} n={countResults({ ...EMPTY_FILTERS, ...f }, "operators")} onGo={onGo} />
        ))}
        <Row href={categoryHref(recent)} label={recent.label} onGo={onGo} />
      </Column>
      <Column title="Look another way">
        {TOOLS.map((t) => (
          <Row key={t.href} {...t} onGo={onGo} />
        ))}
      </Column>
      <p className="col-span-full mt-5 border-t border-line pt-4 text-sm text-ink-600">Numbers count example operators. These are ways to search, not recommendations. Lending puts your capital at risk.</p>
    </div>
  );
}

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="px-2.5 pb-1.5 font-semibold text-ink-900">{title}</p>
      <ul>{children}</ul>
    </div>
  );
}

function Row({ href, label, n, onGo }: { href: string; label: string; n?: number; onGo: () => void }) {
  return (
    <li>
      <Link href={href} onClick={onGo} className="flex min-h-9 items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-[0.9375rem] text-ink-700 hover:bg-ink-100 hover:text-ink-900">
        {label}
        {n !== undefined && (
          <span className="num text-sm text-ink-600">
            {n}
            <span className="sr-only">{n === 1 ? " operator" : " operators"}</span>
          </span>
        )}
      </Link>
    </li>
  );
}
