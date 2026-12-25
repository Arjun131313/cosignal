import Link from "next/link";
import { explainFit, searchHref } from "@/lib/discover";
import { formatPounds } from "@/lib/format";
import type { ServerSupabase } from "@/lib/supabase/server";
import { Card } from "./ui";

/** Up to three projects that fit what an approved investor looks for. Nothing at all for anyone else, or when nothing fits. */
export async function FoundForYou({ supabase }: { supabase: ServerSupabase }) {
  const { data } = await supabase.rpc("search_listings", { p_filters: { matching: true }, p_sort: "match" });
  if (!data?.length) return null;
  const { total } = data[0];
  return (
    <section aria-labelledby="matches">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="matches" className="font-display text-xl text-ink-900">
          Projects that fit what you look for
        </h2>
        <Link href={searchHref({ filters: { matching: true }, sort: "match" })} className="text-sm text-ink-700 underline underline-offset-4">
          {total === 1 ? "See it with your filters" : `See all ${total}`}
        </Link>
      </div>
      <Card flush className="mt-3">
        <ul className="divide-y divide-line" aria-label="Projects that fit what you look for">
          {data.slice(0, 3).map((l) => {
            const { why, gaps } = explainFit(l);
            return (
              <li key={l.id} className="px-5 py-4 sm:px-6">
                <Link href={`/app/discover/${l.id}`} className="break-words font-semibold text-ink-900 underline-offset-4 hover:underline">
                  {l.title}
                </Link>
                <p className="mt-0.5 text-sm text-ink-600">{`${l.town}, seeking ${formatPounds(l.funding_sought)} over ${l.duration_months} months. Self-reported.`}</p>
                <p className="mt-1 text-sm text-ink-700">{[why, ...gaps].join(" ")}</p>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="mt-2 text-xs text-ink-500">A match compares facts with what you asked for. It is not a recommendation. Your capital is at risk.</p>
    </section>
  );
}
