"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { compactPounds, developmentsFor, operatorBySlug, placeLabel, type Development, type Operator } from "@/lib/marketplace";
import { Photo, Portrait, RepaymentStrip } from "./primitives";
import { OperatorFlags, RepaidLine } from "./operator-facts";
import { cx } from "../ui";

/** One result beside the map: a project or a person. */
export function MapRow({ d, o, lit, onNear }: { lit: boolean; onNear: (slug: string) => void } & ({ d: Development; o?: undefined } | { o: Operator; d?: undefined })) {
  const row = useRef<HTMLLIElement>(null);
  const pointed = useRef(false);
  // Chosen on the map: bring it into view. Pointed at in the list: stay still. A phone keeps the map in view instead.
  useEffect(() => {
    if (lit && !pointed.current && window.matchMedia("(min-width: 1024px)").matches) row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lit]);
  const slug = d ? d.slug : o.slug;
  const near = () => {
    pointed.current = true;
    onNear(slug);
  };
  return (
    <li
      ref={row}
      onMouseEnter={near}
      onMouseLeave={() => (pointed.current = false)}
      onFocus={near}
      onBlur={() => (pointed.current = false)}
      className={cx("relative flex scroll-mt-36 gap-4 rounded-2xl border bg-white p-3 transition-colors", lit ? "border-teal-600 ring-1 ring-teal-600" : "border-line")}
    >
      <div className="aspect-square w-24 shrink-0 self-start overflow-hidden rounded-xl bg-paper-2 sm:w-28">
        {d ? <Photo stem={d.photos[0]} alt="" /> : <Portrait slug={o.slug} className="h-full w-full" />}
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <h3 className="font-display text-[1.05rem] leading-snug text-ink-900">
          <Link href={`/marketplace/${d ? "developments" : "operators"}/${slug}`} className="after:absolute after:inset-0">
            {d ? d.title : o.company}
          </Link>
        </h3>
        {d ? (
          <>
            <p className="text-sm text-ink-600">
              {placeLabel(d.place)}. {operatorBySlug(d.operatorSlug)!.company}
            </p>
            <p className="num mt-2 font-semibold text-ink-900">
              {compactPounds(d.fundingRequired)} over {d.durationMonths} months
            </p>
            <p className="text-sm text-ink-600">{d.status}. Self-reported, capital at risk.</p>
          </>
        ) : (
          <>
            <p className="text-sm text-ink-600">
              {o.lead.name}, {o.base.town}. {developmentsFor(o.slug).length} on the map
            </p>
            <RepaidLine o={o} className="mb-1.5 mt-2 text-sm" />
            <RepaymentStrip o={o} />
            <div className="mt-2">
              <OperatorFlags o={o} />
            </div>
          </>
        )}
      </div>
    </li>
  );
}
