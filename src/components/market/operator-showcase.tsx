"use client";

import Link from "next/link";
import { useState } from "react";
import { developmentsFor, operatorBySlug, type Operator } from "@/lib/marketplace";
import { DemoLabel, Photo, Portrait, RepaymentStrip } from "./primitives";
import { OperatorFlags, RepaidLine } from "./operator-facts";
import { buttonClass, cx } from "../ui";

/** Meet an operator on the homepage: pick a face, see their buildings and their record, problems included. */
export function OperatorShowcase({ slugs }: { slugs: string[] }) {
  const people = slugs.map((s) => operatorBySlug(s)).filter((o): o is Operator => Boolean(o));
  const [at, setAt] = useState(0);
  const o = people[at];
  const cover = developmentsFor(o.slug)[0].photos[0];
  return (
    <section aria-label="Example operators" data-testid="operator-showcase" className="min-w-0">
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-window)]">
        <div className="relative aspect-[2/1] lg:aspect-[11/4] bg-paper-2">
          <Photo key={cover} stem={cover} alt="" size="lg" priority sizes="(min-width: 1024px) 36rem, 100vw" className="fade-in" />
          <DemoLabel className="absolute right-3 top-3">Demonstration profile</DemoLabel>
        </div>
        <div key={o.slug} aria-live="polite" className="fade-in px-5 pb-5 sm:px-6">
          <div className="flex items-end gap-4">
            <Portrait slug={o.slug} name={o.lead.name} priority className="relative -mt-12 size-24 shrink-0 rounded-2xl ring-4 ring-white sm:size-28" />
            <div className="min-w-0 pb-1 pt-3">
              <p className="font-display text-xl leading-tight text-ink-900">{o.lead.name}</p>
              <p className="text-sm text-ink-600">
                {o.company}, {o.base.town}
              </p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-4">
            <Big k="Years in property" v={o.yearsExperience} />
            <Big k="Projects completed" v={o.completed} />
            <Big k="Investors who came back" v={`${o.repeatInvestors} of ${o.totalInvestors}`} />
          </dl>
          <div className="mt-5 border-t border-line pt-4">
            <RepaidLine o={o} className="mb-2" />
            <RepaymentStrip o={o} size="lg" />
            <div className="mt-3 flex min-h-7 flex-wrap items-center gap-2">
              <OperatorFlags o={o} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-[16rem] text-xs text-ink-600">Other figures are self-reported. Past repayment does not predict future repayment.</p>
            <Link href={`/marketplace/operators/${o.slug}`} className={buttonClass("secondary")}>
              View profile
            </Link>
          </div>
        </div>
      </div>
      <div role="group" aria-label="Choose an operator" className="mt-4 flex justify-center gap-3">
        {people.map((p, i) => (
          <button
            key={p.slug}
            type="button"
            aria-pressed={i === at}
            aria-label={`${p.lead.name}, ${p.company}`}
            onClick={() => setAt(i)}
            className={cx("size-12 overflow-hidden rounded-full ring-offset-2 ring-offset-paper transition", i === at ? "ring-2 ring-teal-600" : "opacity-70 hover:opacity-100")}
          >
            <Portrait slug={p.slug} className="h-full w-full" />
          </button>
        ))}
      </div>
    </section>
  );
}

function Big({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm leading-snug text-ink-600">{k}</dt>
      <dd className="num font-display text-[1.6rem] leading-tight text-ink-900 sm:text-[1.9rem]">{v}</dd>
    </div>
  );
}
