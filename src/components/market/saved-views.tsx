"use client";

import Link from "next/link";
import { useState } from "react";
import { DEVELOPMENTS, operatorBySlug, readSearch, type Operator } from "@/lib/marketplace";
import { toggleSaved, useSaved } from "./saved-store";
import { DevelopmentCard, OperatorCard } from "./cards";
import { RecentlyViewed } from "./recently-viewed";
import { addList, putIn, removeList, saveShortlists, useShortlists } from "./shortlists";
import { Button, buttonClass, cx } from "../ui";

export function SavedView() {
  const s = useSaved();
  const lists = useShortlists();
  const [picked, setPicked] = useState<string | null>(null);
  // A list that was removed in another tab falls back to everything.
  const only = picked && lists.names.includes(picked) ? picked : null;
  const inList = (item: string) => !only || lists.of[item] === only;
  const allOps = s.operators.map(operatorBySlug).filter(Boolean) as Operator[];
  const allDevs = DEVELOPMENTS.filter((d) => s.developments.includes(d.slug));
  const ops = allOps.filter((o) => inList(`operators/${o.slug}`));
  const devs = allDevs.filter((d) => inList(`developments/${d.slug}`));
  const items = [...allOps.map((o) => `operators/${o.slug}`), ...allDevs.map((d) => `developments/${d.slug}`)];
  return (
    <div className="space-y-12">
      <Lists only={only} onPick={setPicked} count={(name) => items.filter((i) => !name || lists.of[i] === name).length} />
      <section aria-labelledby="h-saved-ops">
        <h2 id="h-saved-ops" className="mb-4 font-display text-2xl text-ink-900">
          Saved operators <span className="num text-ink-400">{ops.length}</span>
        </h2>
        {ops.length === 0 ? (
          <Empty text={only ? `No saved operators in ${only}.` : "Save an operator to follow their track record."} href="/marketplace" cta="Browse operators" />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {ops.map((o) => (
              <li key={o.slug} className="flex flex-col">
                <div className="flex-1">
                  <OperatorCard o={o} />
                </div>
                <PutIn item={`operators/${o.slug}`} name={o.company} />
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
          <Empty text={only ? `No favourite developments in ${only}.` : "Favourite a development to keep an eye on its updates."} href="/marketplace?tab=developments" cta="Browse developments" />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {devs.map((d) => (
              <li key={d.slug} className="flex flex-col">
                <div className="flex-1">
                  <DevelopmentCard d={d} />
                </div>
                <PutIn item={`developments/${d.slug}`} name={d.title} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="h-searches">
        <h2 id="h-searches" className="mb-4 font-display text-2xl text-ink-900">
          Saved searches <span className="num text-ink-400">{s.searches.length}</span>
        </h2>
        {s.searches.length === 0 ? (
          <Empty text="Choose some filters, then press “Save this search”." href="/marketplace?tab=developments" cta="Browse developments" />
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
      <RecentlyViewed limit={12} />
      <p className="text-xs text-ink-500">Saved items and shortlists are kept in this browser only and are never sent to us.</p>
    </div>
  );
}

/** Named shortlists: pick one to see only what is in it, or start a new one. */
function Lists({ only, onPick, count }: { only: string | null; onPick: (name: string | null) => void; count: (name: string | null) => number }) {
  const lists = useShortlists();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  return (
    <section aria-labelledby="h-lists" className="rounded-2xl bg-paper p-5 sm:p-6">
      <h2 id="h-lists" className="font-display text-xl text-ink-900">
        Your shortlists
      </h2>
      <div role="group" aria-label="Show" className="mt-3 flex flex-wrap gap-2">
        {[null, ...lists.names].map((n) => (
          <button
            key={n ?? ""}
            type="button"
            aria-pressed={only === n}
            onClick={() => onPick(n)}
            className={cx("min-h-10 max-w-full break-words rounded-full px-4 text-[0.9375rem] font-medium ring-1 ring-inset", only === n ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-ink-200 hover:ring-ink-400")}
          >
            {n ?? "Everything saved"} <span className="num">{count(n)}</span>
          </button>
        ))}
      </div>
      <form
        className="mt-4 flex max-w-md flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const next = addList(lists, name);
          if (typeof next === "string") return setProblem(next);
          saveShortlists(next);
          setName("");
          setProblem("");
        }}
      >
        <label className="min-w-48 flex-1 text-sm font-medium text-ink-900">
          New shortlist
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Such as: To call in January" aria-describedby="list-problem" className="control mt-1" />
        </label>
        <Button type="submit" variant="secondary">
          Add
        </Button>
      </form>
      <p id="list-problem" role="status" className="mt-2 text-sm text-rust-700 empty:hidden">
        {problem}
      </p>
      {only && (
        <button
          type="button"
          onClick={() => {
            saveShortlists(removeList(lists, only));
            onPick(null);
          }}
          className="mt-2 min-h-9 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900"
        >
          Remove the shortlist &ldquo;{only}&rdquo; and keep what is in it
        </button>
      )}
    </section>
  );
}

function PutIn({ item, name }: { item: string; name: string }) {
  const lists = useShortlists();
  if (lists.names.length === 0) return null;
  return (
    <label className="mt-2 flex items-center gap-3 text-sm text-ink-600">
      Shortlist<span className="sr-only"> for {name}</span>
      <select value={lists.of[item] ?? ""} onChange={(e) => saveShortlists(putIn(lists, item, e.target.value))} className="control min-w-0 flex-1">
        <option value="">None</option>
        {lists.names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-6">
      <p className="text-ink-700">{text}</p>
      <Link href={href} className={buttonClass("secondary")}>
        {cta}
      </Link>
    </div>
  );
}

