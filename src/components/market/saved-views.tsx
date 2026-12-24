"use client";

import Link from "next/link";
import { DEVELOPMENTS, developmentsFor, operatorBySlug, readSearch, type Operator } from "@/lib/marketplace";
import { toggleSaved, useSaved } from "./saved-store";
import { DevelopmentCard, OperatorCard } from "./cards";
import { RecentlyViewed } from "./recently-viewed";

export function SavedView() {
  const s = useSaved();
  const ops = s.operators.map(operatorBySlug).filter(Boolean) as Operator[];
  const devs = DEVELOPMENTS.filter((d) => s.developments.includes(d.slug));
  return (
    <div className="space-y-12">
      <section aria-labelledby="h-searches">
        <h2 id="h-searches" className="mb-4 font-display text-2xl text-ink-900">
          Saved searches <span className="num text-ink-400">{s.searches.length}</span>
        </h2>
        {s.searches.length === 0 ? (
          <Empty text="Choose some filters, then press “Save this search”." href="/marketplace" cta="Browse developments" />
        ) : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {s.searches.map((q) => {
                const x = readSearch(q);
                return (
                  <li key={q} className="flex items-center justify-between gap-4 py-3">
                    <Link href={x.href} className="min-w-0 hover:underline">
                      <span className="block font-medium text-ink-900">{x.name}</span>
                      <span className="text-sm text-ink-600">
                        {x.count} {x.count === 1 ? x.tab.slice(0, -1) : x.tab} now
                      </span>
                    </Link>
                    <button type="button" onClick={() => toggleSaved("searches", q)} className="min-h-9 shrink-0 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900">
                      Remove<span className="sr-only"> search: {x.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-sm text-ink-600">We do not send alerts for these yet. That needs an email service and legal advice first.</p>
          </>
        )}
      </section>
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
                <p className="mt-2 text-xs text-ink-500">{developmentsFor(o.slug).filter((d) => d.status === "Seeking capital").length} seeking capital</p>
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
      <RecentlyViewed limit={12} />
      <p className="text-xs text-ink-500">Saved items are kept in this browser only and are never sent to us.</p>
    </div>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-6">
      <p className="text-ink-700">{text}</p>
      <Link href={href} className="rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white">
        {cta}
      </Link>
    </div>
  );
}

