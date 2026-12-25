"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";
import { Photo } from "./primitives";
import { cx } from "../ui";

export function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const [i, setI] = useState(0);
  const go = (d: number) => setI((v) => (v + d + photos.length) % photos.length);
  const from = useRef<number | null>(null);
  return (
    <div className="grid gap-2 md:grid-cols-[1fr_9rem]">
      <div
        className="group relative aspect-[4/3] touch-pan-y overflow-hidden bg-paper-2 max-sm:-mx-5 sm:aspect-[16/10] sm:rounded-2xl"
        // A sideways swipe turns the page. The buttons and pictures below do the same without one.
        onTouchStart={(e) => (from.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const moved = from.current === null ? 0 : e.changedTouches[0].clientX - from.current;
          from.current = null;
          if (photos.length > 1 && Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
        }}
      >
        <Photo key={photos[i]} stem={photos[i]} alt={`${title}, photo ${i + 1} of ${photos.length}`} size="lg" priority={i === 0} className="fade-in" />
        {photos.length > 1 && (
          <>
            <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-900 shadow-[var(--shadow-card)] hover:bg-white max-sm:hidden">
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => go(1)} className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-900 shadow-[var(--shadow-card)] hover:bg-white max-sm:hidden">
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <p className="num absolute bottom-3 right-3 rounded-md bg-night/70 px-2.5 py-1 text-xs text-white" aria-live="polite">
              {i + 1} / {photos.length}
            </p>
          </>
        )}
      </div>
      <ul className="no-scrollbar -m-0.5 flex gap-2 overflow-x-auto p-0.5 md:flex-col md:overflow-visible">
        {photos.map((p, n) => (
          <li key={p} className="shrink-0">
            <button
              type="button"
              aria-label={`Show photo ${n + 1}`}
              aria-current={n === i}
              onClick={() => setI(n)}
              className={cx("block h-20 w-28 overflow-hidden rounded-lg ring-2 transition md:h-[5.5rem] md:w-full", n === i ? "ring-ink-900" : "opacity-75 ring-transparent hover:opacity-100")}
            >
              <Photo stem={p} alt="" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Drag or use the arrow keys to compare the property before and after the works. */
export function BeforeAfter({ before, after, title }: { before: string; after: string; title: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative aspect-[16/10] select-none overflow-hidden rounded-[var(--radius-card)] bg-paper-2">
      <Photo stem={after} alt={`${title} after the works`} size="lg" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Photo stem={before} alt={`${title} before the works`} size="lg" />
      </div>
      <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%` }} aria-hidden="true">
        <div className="absolute inset-y-0 -left-px w-0.5 bg-white" />
        <div className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md bg-white text-ink-900 shadow-[var(--shadow-lift)]">
          <MoveHorizontal size={18} />
        </div>
      </div>
      <span className="absolute left-3 top-3 rounded-md bg-night/75 px-2.5 py-1 text-xs font-medium text-white">Before</span>
      <span className="absolute right-3 top-3 rounded-md bg-night/75 px-2.5 py-1 text-xs font-medium text-white">After</span>
      <label className="absolute inset-0 cursor-ew-resize">
        <span className="sr-only">Compare before and after</span>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="h-full w-full cursor-ew-resize opacity-0" />
      </label>
    </div>
  );
}
