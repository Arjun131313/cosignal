"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { DEVELOPMENTS, STRATEGIES, type Strategy } from "@/lib/marketplace";
import { DevelopmentCard } from "./cards";
import { cx } from "../ui";

/** A small, working slice of the marketplace on the homepage: pick a strategy and the cards change. */
export function MarketplaceTeaser() {
  const [s, setS] = useState<Strategy | "All">("All");
  const reduce = useReducedMotion();
  const list = useMemo(() => (s === "All" ? DEVELOPMENTS.filter((d) => d.status !== "Completed") : DEVELOPMENTS.filter((d) => d.strategy === s)).slice(0, 3), [s]);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by strategy">
        {(["All", ...STRATEGIES] as const).map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={s === x}
            onClick={() => setS(x)}
            className={cx("rounded-md px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition", s === x ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-line hover:ring-ink-300")}
          >
            {x}
          </button>
        ))}
        <Link href={s === "All" ? "/marketplace" : `/marketplace?strategies=${encodeURIComponent(s)}`} className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-brick-600 hover:underline">
          Open the full marketplace <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {/* Phones swipe through the cards instead of scrolling past three full-height ones. */}
      <ul className="mt-6 grid gap-5 max-md:-mx-5 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:gap-4 max-md:overflow-x-auto max-md:scroll-px-5 max-md:px-5 max-md:pb-3 md:grid-cols-3" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((d) => (
            <motion.li
              key={d.slug}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.25 }}
              className="max-md:w-[82%] max-md:shrink-0 max-md:snap-start"
            >
              <DevelopmentCard d={d} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
