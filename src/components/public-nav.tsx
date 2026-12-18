"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

export const PUBLIC_NAV = [
  { href: "/for-operators", label: "For operators" },
  { href: "/for-lenders", label: "For lenders" },
  { href: "/sample-profile", label: "Sample profile" },
  { href: "/discover", label: "Discovery (not live)" },
  { href: "/pricing", label: "Pricing" },
  { href: "/demo", label: "Try the demo" },
];

/** Public site navigation. On small screens it becomes a scrolling row under the logo. */
export function PublicNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <ul className={cx("flex items-center gap-1 text-sm", className)}>
      {PUBLIC_NAV.map((n) => {
        const active = pathname === n.href;
        return (
          <li key={n.href} className="shrink-0">
            <Link
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cx("block rounded-md px-2.5 py-1.5 text-ink-700 hover:bg-ink-100 hover:text-ink-900", active && "bg-ink-100 font-semibold text-ink-900")}
            >
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
