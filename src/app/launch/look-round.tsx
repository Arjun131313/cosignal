import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { compactPounds, developmentBySlug, placeLabel, securityShort } from "@/lib/marketplace";
import { CATEGORIES, categoryHref } from "@/lib/marketplace/categories";
import { Photo } from "@/components/market/primitives";
import { buttonClass } from "@/components/ui";

/** One made-up project of each kind, from the demonstration marketplace. */
const PROJECTS = ["sneinton-seven-bed-hmo", "walthamstow-garden-flat", "gateshead-bank-to-flats", "llandaff-four-homes"].map((s) => developmentBySlug(s)!);

/** "Recently added" says nothing on its own here, so it is left to the marketplace. */
const KINDS = CATEGORIES.filter((c) => c.key !== "recent");

/** The working marketplace, a press away. Everything in it is fictional, and the page it opens carries the demonstration banner. */
export function LookRound() {
  return (
    <>
      <ul className="mt-7 flex flex-wrap gap-2">
        {KINDS.map((c) => (
          <li key={c.key}>
            <Link href={categoryHref(c)} prefetch={false} className="flex h-11 items-center rounded-full border border-ink-300 bg-white px-4 text-[0.9375rem] font-semibold text-ink-900 transition-colors hover:border-ink-900">
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
      {/* On a phone the row slides sideways, with the next card showing at the edge. */}
      <ul className="-mx-5 mt-7 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:px-0">
        {PROJECTS.map((d) => (
          <li key={d.slug} className="group relative w-[17rem] shrink-0 snap-start lg:w-auto">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-paper-2">
              <Photo stem={d.photos[0]} alt="" className="transition-transform duration-500 group-hover:scale-[1.03]" />
            </div>
            <p className="mt-3 text-sm text-ink-600">Made-up project, {placeLabel(d.place)}</p>
            <h3 className="mt-0.5 font-display text-lg leading-snug text-ink-900">
              <Link href={`/marketplace/developments/${d.slug}`} prefetch={false} className="rounded after:absolute after:inset-0 group-hover:underline group-hover:decoration-ink-300 group-hover:underline-offset-4">
                {d.title}
              </Link>
            </h3>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              {[
                ["Needed", compactPounds(d.fundingRequired)],
                ["Loan length", `${d.durationMonths} months`],
                ["Security offered", securityShort(d.security)],
              ].map(([t, v]) => (
                <div key={t} className="flex justify-between gap-3">
                  <dt className="text-ink-600">{t}</dt>
                  <dd className="num text-right font-semibold text-ink-900">{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <Link href="/marketplace" prefetch={false} className={buttonClass("secondary", "lg", "mt-8 max-sm:w-full")}>
        Search the example marketplace <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </>
  );
}
