import Link from "next/link";
import { Card, buttonClass, cx } from "./ui";

export type CompareColumn = { id: string; name: string; href: string; removeHref: string };

/** Up to four things side by side. A row whose answers are not all the same says "Differs". */
export function CompareTable({ corner, columns, rows }: { corner: string; columns: CompareColumn[]; rows: [label: string, values: string[]][] }) {
  return (
    <Card flush>
      <div tabIndex={0} role="region" aria-label="Comparison table, scrolls sideways" className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line align-top">
              <th scope="col" className="sticky left-0 bg-white p-3 font-normal text-ink-500">{corner}</th>
              {columns.map((c) => (
                <th key={c.id} scope="col" className="p-3 font-semibold">
                  <Link href={c.href} className="break-words underline underline-offset-4">
                    {c.name}
                  </Link>
                  <Link href={c.removeHref} className="mt-1 block text-xs font-normal text-ink-600 underline underline-offset-4 print:hidden">
                    Remove<span className="sr-only"> {c.name}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, values]) => {
              const differs = new Set(values).size > 1;
              return (
                <tr key={label} className="border-b border-line align-top last:border-0">
                  <th scope="row" className="sticky left-0 w-40 bg-white p-3 font-normal text-ink-600">
                    {label}
                    {differs && <span className="mt-0.5 block text-xs font-semibold text-ink-900">Differs</span>}
                  </th>
                  {values.map((v, i) => (
                    <td key={columns[i].id} className={cx("num p-3 text-ink-900", differs && "font-semibold")}>
                      {v}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Stays in view while somebody chooses what to compare. */
export function CompareTray({ count, most, clearHref, compareHref }: { count: number; most: number; clearHref: string; compareHref: string }) {
  if (!count) return null;
  return (
    <div role="region" aria-label="Comparing" className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-white p-3 shadow-lg max-lg:bottom-20">
      <p className="text-sm font-semibold text-ink-900">{`${count} of ${most} chosen to compare`}</p>
      <div className="flex gap-2">
        <Link href={clearHref} scroll={false} className={buttonClass("ghost", "sm")}>
          Clear
        </Link>
        <Link href={compareHref} className={buttonClass("primary", "sm")}>
          Compare
        </Link>
      </div>
    </div>
  );
}
