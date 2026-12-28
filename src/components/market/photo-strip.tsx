"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Photo } from "./primitives";
import { cx } from "../ui";

/**
 * Photos on a card that can be flicked through without opening it. Only the
 * first is downloaded until somebody asks for the next. The photos are
 * decoration here (the page behind the card describes them), so the link
 * around them is left to the card's title for screen readers and the keyboard.
 */
export function PhotoStrip({ stems, href, name, priority, dots = "center" }: { stems: string[]; href: string; name: string; priority?: boolean; /** To the right where a portrait covers the bottom left corner. */ dots?: "center" | "right" }) {
  const [at, setAt] = useState(0);
  const [loaded, setLoaded] = useState(1);
  const from = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const many = stems.length > 1;

  const go = (step: number) => {
    const next = (at + step + stems.length) % stems.length;
    setLoaded((n) => Math.max(n, next + 1));
    setAt(next);
  };

  return (
    <div
      className="absolute inset-0 z-[1]"
      onPointerEnter={() => many && setLoaded((n) => Math.max(n, 2))}
      onTouchStart={(e) => {
        from.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        swiped.current = false;
        if (many) setLoaded((n) => Math.max(n, 2));
      }}
      onTouchEnd={(e) => {
        const a = from.current;
        from.current = null;
        if (!a || !many) return;
        const dx = e.changedTouches[0].clientX - a.x;
        const dy = e.changedTouches[0].clientY - a.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
        swiped.current = true;
        // At either end a swipe stops. Only the arrows go round.
        if (at + (dx < 0 ? 1 : -1) in stems) go(dx < 0 ? 1 : -1);
      }}
    >
      <Link
        href={href}
        aria-hidden="true"
        tabIndex={-1}
        draggable={false}
        onClick={(e) => {
          if (swiped.current) e.preventDefault();
          swiped.current = false;
        }}
        className="block h-full touch-pan-y"
      >
        <span className="flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${at * 100}%)` }}>
          {stems.map((stem, i) => (
            <span key={stem} className="block h-full w-full shrink-0">
              {(i < loaded || i === at) && <Photo stem={stem} alt="" priority={priority && i === 0} />}
            </span>
          ))}
        </span>
      </Link>
      {many && (
        <>
          <Arrow side="left" label={`Previous photo of ${name}`} onClick={() => go(-1)} />
          <Arrow side="right" label={`Next photo of ${name}`} onClick={() => go(1)} />
          <span aria-hidden="true" className={cx("pointer-events-none absolute inset-x-0 bottom-2.5 flex gap-1.5", dots === "center" ? "justify-center" : "justify-end pr-3.5")}>
            {stems.map((s, i) => (
              <span key={s} className={cx("size-1.5 rounded-full shadow-[0_0_2px_rgba(16,33,61,.6)]", i === at ? "bg-white" : "bg-white/60")} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}

function Arrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx(
        "absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-ink-900 opacity-0 shadow-[var(--shadow-card)] transition-opacity hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon size={19} aria-hidden="true" />
    </button>
  );
}
