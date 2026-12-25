"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { HELP_ARTICLES, HELP_GROUPS, type HelpArticle, searchHelp } from "@/lib/help-articles";

function Articles({ items }: { items: readonly HelpArticle[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((x) => (
        <details key={x.id} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
            <h3 className="font-semibold text-ink-900">{x.q}</h3>
            <Plus size={18} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
          </summary>
          {/* The anchor sits inside, so a link to one question opens it. */}
          <p id={x.id} className="scroll-mt-24 pb-5 text-ink-700">
            {x.a}
          </p>
        </details>
      ))}
    </div>
  );
}

/** Searching happens in the browser: what somebody types is sent nowhere. */
export function HelpSearch() {
  const [query, setQuery] = useState("");
  const id = useId();
  // A link to one answer opens it, also when it came from the quick search.
  useEffect(() => {
    const show = () => {
      const answer = window.location.hash.length > 1 && document.getElementById(window.location.hash.slice(1));
      const box = answer && answer.closest("details");
      if (box) box.open = true;
    };
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);
  const typed = query.trim() !== "";
  const found = searchHelp(query);
  return (
    <div className="max-w-3xl">
      <label htmlFor={id} className="font-semibold text-ink-900">
        Search help
      </label>
      <div className="relative mt-2">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
        <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" className="control w-full !pl-11" />
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm text-ink-600">
        {typed && (found.length ? `${found.length} ${found.length === 1 ? "answer" : "answers"}` : "")}
      </p>
      {typed ? (
        found.length ? (
          <section aria-label="Answers found">
            <h2 className="sr-only">Answers found</h2>
            <Articles items={found} />
          </section>
        ) : (
          <p className="rounded-[var(--radius-card)] border border-line p-5 text-ink-700">
            No answer matches that. Try fewer words, or{" "}
            <Link href="/contact" className="font-semibold text-ink-900 underline underline-offset-2">
              write to us
            </Link>
            .
          </p>
        )
      ) : (
        <div className="grid gap-10">
          {HELP_GROUPS.map((g) => (
            <section key={g.key} aria-labelledby={`h-${g.key}`}>
              <h2 id={`h-${g.key}`} className="mb-3 font-display text-[1.45rem] text-ink-900">
                {g.label}
              </h2>
              <Articles items={HELP_ARTICLES.filter((a) => a.group === g.key)} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
