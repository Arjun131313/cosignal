"use client";

import Link from "next/link";
import { developmentBySlug, operatorBySlug, placeLabel } from "@/lib/marketplace";
import { clearSaved, useSaved } from "./saved-store";

/** The pages this browser opened last. Shows nothing until there is something to show. */
export function RecentlyViewed({ limit = 6 }: { limit?: number }) {
  const items = useSaved()
    .viewed.map((v) => {
      const [kind, slug] = v.split("/");
      if (kind === "operators") {
        const o = operatorBySlug(slug);
        return o && { href: `/marketplace/operators/${slug}`, title: o.company, note: `Operator, ${o.base.town}` };
      }
      const d = developmentBySlug(slug);
      return d && { href: `/marketplace/developments/${slug}`, title: d.title, note: placeLabel(d.place) };
    })
    .filter((x) => !!x)
    .slice(0, limit);
  if (!items.length) return null;
  return (
    <section aria-labelledby="h-viewed">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="h-viewed" className="text-lg font-semibold text-ink-900">
          Recently viewed
        </h2>
        <button type="button" onClick={() => clearSaved("viewed")} className="min-h-9 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900">
          Clear
        </button>
      </div>
      <ul className="mt-1 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <li key={i.href} className="border-b border-line">
            <Link href={i.href} className="block py-2.5 text-sm hover:underline">
              <span className="font-medium text-ink-900">{i.title}</span>
              <span className="block text-ink-600">{i.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
