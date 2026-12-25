"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { compactPounds, operatorBySlug, type Development } from "@/lib/marketplace";
import { IRELAND_PATH, MAP_H, MAP_W, UK_PATH, project } from "@/lib/marketplace/uk-map";
import { Avatar, Photo } from "./primitives";
import { cx } from "../ui";

const ZOOMS = [1, 1.7, 2.6];

/**
 * An interactive map drawn as SVG from public-domain outlines. No map tiles,
 * no third-party requests and no API key, so it costs nothing and works
 * offline. Real map tiles (MapLibre with OpenFreeMap) can replace it later.
 */
export function UkMap({ developments, className, tone = "light", compact, split }: { developments: Development[]; className?: string; tone?: "light" | "dark"; compact?: boolean; /** Beside a list: which pins are lit, and what to do when one is chosen. */ split?: { lit: string[]; onPick: (slug: string) => void } }) {
  const [own, setOwn] = useState<string | null>(split ? null : (developments[0]?.slug ?? null));
  const active = split ? (split.lit[0] ?? null) : own;
  const setActive = split ? split.onPick : setOwn;
  const [zoom, setZoom] = useState(0);
  const pins = useMemo(() => developments.map((d) => ({ d, ...project(d.place.lng, d.place.lat) })), [developments]);
  const current = pins.find((p) => p.d.slug === active) ?? null;

  // Zoom towards the selected pin, kept inside the map.
  const z = ZOOMS[zoom];
  const w = MAP_W / z;
  const h = MAP_H / z;
  const cx0 = current && zoom > 0 ? current.x : MAP_W / 2 + 40;
  const cy0 = current && zoom > 0 ? current.y : MAP_H / 2 + 60;
  const x = Math.min(Math.max(cx0 - w / 2, 0), MAP_W - w);
  const y = Math.min(Math.max(cy0 - h / 2, 0), MAP_H - h);
  const dark = tone === "dark";
  const r = 7 / z;

  return (
    <div className={cx("relative grid gap-4", !compact && !split && "lg:grid-cols-[1fr_20rem]", className)}>
      <div className={cx("relative overflow-hidden rounded-[var(--radius-card)]", dark ? "bg-night-2" : "border border-line bg-[#eef1f4]")}>
        <svg
          viewBox={`${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`}
          className={cx("block h-full w-full", split ? "max-h-[45vh] lg:max-h-[calc(100vh-11rem)]" : "max-h-[38rem]")}
          role="group"
          aria-label={`Map of ${developments.length} fictional developments across the UK`}
        >
          <path d={IRELAND_PATH} fill={dark ? "#1a2540" : "#e3e7ec"} stroke={dark ? "#24304d" : "#d4dae2"} strokeWidth={0.8 / z} />
          <path d={UK_PATH} fill={dark ? "#1f2b48" : "#ffffff"} stroke={dark ? "#33416a" : "#c9d0da"} strokeWidth={0.9 / z} />
          {pins.map(({ d, x: px, y: py }) => {
            const on = split ? split.lit.includes(d.slug) : d.slug === active;
            const fill = d.status === "Seeking capital" ? "var(--color-teal-600)" : d.status === "Completed" ? "#64748b" : "var(--color-sky-600)";
            return (
              <g key={d.slug}>
                {on && <circle cx={px} cy={py} r={r * 2.4} fill={fill} opacity={0.18} className="pin-pulse" style={{ transformOrigin: `${px}px ${py}px` }} />}
                <circle
                  cx={px}
                  cy={py}
                  r={on ? r * 1.35 : r}
                  fill={fill}
                  stroke="#fff"
                  strokeWidth={2 / z}
                  tabIndex={0}
                  role="button"
                  aria-label={`${d.title}, ${d.place.town}. ${d.status}.`}
                  aria-pressed={on}
                  onMouseEnter={() => setActive(d.slug)}
                  onFocus={() => setActive(d.slug)}
                  onClick={() => setActive(d.slug)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActive(d.slug);
                      setZoom((v) => Math.max(v, 1));
                    }
                  }}
                  className="cursor-pointer outline-none transition-[r] focus-visible:stroke-[var(--color-sky-700)]"
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
          <button type="button" aria-label="Zoom in" onClick={() => setZoom((v) => Math.min(v + 1, ZOOMS.length - 1))} className="p-2 text-ink-800 hover:bg-ink-100 disabled:opacity-40" disabled={zoom === ZOOMS.length - 1}>
            <Plus size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Zoom out" onClick={() => setZoom((v) => Math.max(v - 1, 0))} className="border-t border-line p-2 text-ink-800 hover:bg-ink-100 disabled:opacity-40" disabled={zoom === 0}>
            <Minus size={16} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Reset map" onClick={() => setZoom(0)} className="border-t border-line p-2 text-ink-800 hover:bg-ink-100">
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
        <ul className={cx("absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-lg px-2.5 py-1.5 text-xs", dark ? "bg-night/80 text-white/80" : "bg-white/90 text-ink-700")}>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
            Seeking capital
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-600" aria-hidden="true" />
            Fully committed
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#64748b]" aria-hidden="true" />
            Completed
          </li>
        </ul>
      </div>
      {current && !split && <MapCard d={current.d} dark={dark} floating={compact} />}
    </div>
  );
}

function MapCard({ d, dark, floating }: { d: Development; dark: boolean; floating?: boolean }) {
  const o = operatorBySlug(d.operatorSlug)!;
  return (
    <div
      aria-live="polite"
      className={cx(
        "overflow-hidden rounded-[var(--radius-card)] bg-white text-ink-900 shadow-[var(--shadow-lift)]",
        floating ? "absolute bottom-14 right-3 w-64 max-sm:hidden" : "self-start",
        !dark && !floating && "border border-line",
      )}
    >
      <div className="aspect-[16/10] bg-paper-2">
        <Photo stem={d.photos[0]} alt="" />
      </div>
      <div className="p-4">
        <p className="text-xs text-ink-500">
          {d.strategy} in {d.place.town}
        </p>
        <p className="mt-0.5 font-semibold leading-snug">{d.title}</p>
        <p className="num mt-2 text-sm text-ink-700">
          {compactPounds(d.fundingRequired)} funding need over {d.durationMonths} months
        </p>
        <div className="mt-3 flex items-center gap-2 text-sm text-ink-700">
          <Avatar operator={o} size={24} />
          {o.company}
        </div>
        <Link href={`/marketplace/developments/${d.slug}`} className="mt-3 inline-block text-sm font-semibold text-teal-600 hover:underline">
          View development
        </Link>
      </div>
    </div>
  );
}
