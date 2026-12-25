"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, GitCompareArrows, Heart, Lock, X } from "lucide-react";
import { COMPARE_LIMIT, toggleSaved, useSaved, type SavedKind } from "./saved-store";
import { developmentBySlug, operatorBySlug } from "@/lib/marketplace";
import { Photo, Portrait } from "./primitives";
import { cx } from "../ui";

/** An icon over a word, for the bar at the bottom of a phone. */
const BAR_BUTTON = "h-12 min-w-16 flex-col gap-0.5 px-1 max-[359px]:min-w-0 text-[0.8125rem] font-medium text-ink-700";

/** Save an operator or favourite a development. Stored in this browser only. */
export function SaveButton({ kind, slug, name, variant = "icon" }: { kind: Extract<SavedKind, "operators" | "developments">; slug: string; name: string; variant?: "icon" | "full" | "bar" }) {
  const saved = useSaved()[kind].includes(slug);
  const verb = kind === "operators" ? "Save" : "Favourite";
  const Icon = kind === "operators" ? (saved ? BookmarkCheck : Bookmark) : Heart;
  const label = saved ? `${kind === "operators" ? "Saved" : "Favourited"}: ${name}` : `${verb} ${name}`;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={variant === "icon" ? label : undefined}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSaved(kind, slug);
      }}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg transition",
        variant === "bar" ? BAR_BUTTON : variant === "icon" ? "h-10 w-10 bg-white/95 text-ink-900 shadow-[var(--shadow-card)] " : "h-10 px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400",
        saved && variant === "full" && "bg-ink-900 text-white ring-ink-900",
      )}
    >
      <Icon size={variant === "bar" ? 20 : 17} aria-hidden="true" className={cx(saved && "fill-current", saved && variant !== "full" && "text-teal-600")} />
      {variant !== "icon" && (saved ? (kind === "operators" ? "Saved" : "Favourited") : verb)}
    </button>
  );
}

/** Operators and developments are compared separately: their facts are not alike. */
export type CompareKind = "operators" | "developments";
const LIST = { operators: "compare", developments: "compareDevs" } as const;

export function CompareButton({ slug, name, variant = "chip", kind = "operators" }: { slug: string; name: string; variant?: "chip" | "full" | "bar"; kind?: CompareKind }) {
  const list = useSaved()[LIST[kind]];
  const on = list.includes(slug);
  const [refused, setRefused] = useState(false);
  return (
    <>
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setRefused(toggleSaved(LIST[kind], slug) === "full");
      }}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg transition",
        variant === "bar" ? cx(BAR_BUTTON, on && "text-teal-700") : "font-medium ring-1 ring-inset",
        variant === "chip" && "h-9 px-3 text-sm",
        variant === "full" && "h-10 px-4 text-sm font-semibold",
        variant !== "bar" && (on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-ink-200 hover:ring-ink-400"),
      )}
    >
      <GitCompareArrows size={variant === "bar" ? 20 : 15} aria-hidden="true" />
      <span>{on ? "Comparing" : refused && list.length >= COMPARE_LIMIT ? `${COMPARE_LIMIT} chosen, remove one first` : "Compare"}</span>
      <span className="sr-only"> {name}</span>
    </button>
    <span role="status" className="sr-only">{refused && !on ? `You can compare ${COMPARE_LIMIT} ${kind}. Remove one first.` : ""}</span>
    </>
  );
}

/** Floating tray once something is in the comparison list. Sits above the bar on a phone. */
export function CompareTray({ kind = "operators" }: { kind?: CompareKind }) {
  const list = useSaved()[LIST[kind]];
  if (list.length === 0) return null;
  const things = list.flatMap((slug) => {
    if (kind === "operators") {
      const o = operatorBySlug(slug);
      return o ? [{ slug, name: o.company, face: <Portrait slug={slug} className="h-full w-full" /> }] : [];
    }
    const d = developmentBySlug(slug);
    return d ? [{ slug, name: d.title, face: <Photo stem={d.photos[0]} alt="" /> }] : [];
  });
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--phone-bar,0px)+0.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-3 print:hidden">
      <div role="region" aria-label="Comparison" className="panel-in pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl bg-night p-2.5 pl-3 text-white shadow-[var(--shadow-lift)] sm:gap-5">
        <ul className="flex gap-2">
          {things.map((t) => (
            <li key={t.slug} className="relative">
              <span className="block size-11 overflow-hidden rounded-lg bg-night-2">{t.face}</span>
              <button
                type="button"
                onClick={() => toggleSaved(LIST[kind], t.slug)}
                aria-label={`Remove ${t.name} from the comparison`}
                className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-white text-ink-900 shadow-[var(--shadow-card)] hover:bg-ink-100"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
          {Array.from({ length: COMPARE_LIMIT - things.length }, (_, i) => (
            <li key={i} aria-hidden="true" className="size-11 rounded-lg border border-dashed border-white/35 max-sm:hidden" />
          ))}
        </ul>
        <span className="text-sm text-white/85 max-sm:hidden">{things.length === 1 ? "Add another to compare" : `${things.length} of ${COMPARE_LIMIT} chosen`}</span>
        <Link href={kind === "operators" ? "/marketplace/compare" : "/marketplace/compare?show=developments"} className="inline-flex h-11 shrink-0 items-center rounded-lg bg-white px-5 font-semibold text-night hover:bg-paper">
          Compare
        </Link>
      </div>
    </div>
  );
}

/**
 * Anything that would start a regulated activity (an introduction, an
 * expression of interest, an investment) opens this instead. Nothing is sent.
 */
export function DemoActionButton({
  children,
  what,
  className,
  body,
  simulate,
}: {
  children: React.ReactNode;
  what: string;
  className?: string;
  body?: React.ReactNode;
  /** Where the fictional simulation of this step continues, in this browser only. */
  simulate?: { href: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-labelledby="demo-dialog-title"
        className="m-auto w-[min(92vw,30rem)] rounded-2xl p-0 text-ink-900 shadow-[var(--shadow-lift)] backdrop:bg-night/60 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-teal-50 text-teal-600">
              <Lock size={18} aria-hidden="true" />
            </span>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-ink-500 hover:bg-ink-100" aria-label="Close">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 id="demo-dialog-title" className="mt-4 font-display text-xl">
            {what} is switched off in demonstration mode
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">
            {body ?? (
              <>
            This operator and development are fictional. On a live service, this is where an investor who had completed the listed checks would ask for an
            introduction. Introducing investors to property borrowers can be a regulated activity in the UK, so it stays switched off for real users until a
            specialist solicitor has advised in writing on how to do it lawfully.
              </>
            )}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">Nothing has been sent and nobody has been contacted.</p>
          {simulate && (
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              You can still try every step with fictional people. The simulation runs in this browser only and sends nothing.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {simulate && (
              <Link href={simulate.href} onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700">
                {simulate.label}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={simulate ? "h-10 rounded-md px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400" : "h-10 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"}
            >
              Keep exploring
            </button>
            <Link href="/#pilot" onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-md px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400">
              About the founding pilot
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
