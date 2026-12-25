import Link from "next/link";
import { IRELAND_PATH, MAP_H, MAP_W, UK_PATH, project } from "@/lib/marketplace/uk-map";
import { REGION_POINTS } from "@/lib/showcase";
import { cx } from "./ui";

/** How many projects are in each area. Choosing one narrows the search to it. Drawn here, so nothing is asked of a map company. */
export function RegionMap({ areas }: { areas: { region: string; count: number; on: boolean; href: string }[] }) {
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-[var(--radius-card)] border border-line bg-[#eef1f4]">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="block w-full" aria-hidden="true">
        <path d={IRELAND_PATH} fill="#e3e7ec" stroke="#d4dae2" strokeWidth={0.8} />
        <path d={UK_PATH} fill="#ffffff" stroke="#c9d0da" strokeWidth={0.9} />
      </svg>
      <ul aria-label="Projects by area">
        {areas.map((a) => {
          const { x, y } = project(...REGION_POINTS[a.region]);
          return (
            <li key={a.region} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(x / MAP_W) * 100}%`, top: `${(y / MAP_H) * 100}%` }}>
              <Link
                href={a.href}
                scroll={false}
                title={a.region}
                aria-current={a.on ? "true" : undefined}
                className={cx("num grid h-8 min-w-8 place-items-center rounded-full border px-2 text-sm font-semibold", a.on ? "border-ink-900 bg-ink-900 text-white" : "border-ink-400 bg-white text-ink-900 hover:bg-ink-100")}
              >
                <span className="sr-only">{`${a.region}: `}</span>
                {a.count}
                <span className="sr-only">{a.count === 1 ? " project" : " projects"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
