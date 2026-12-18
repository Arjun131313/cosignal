"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PUBLIC_NAV } from "@/lib/site-nav";
import { cx } from "./ui";

/** Public site navigation. On small screens it becomes a scrolling row under the logo. */
export function PublicNav({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const pathname = usePathname();
  return (
    <ul className={cx("flex items-center gap-0.5 text-sm", className)}>
      {PUBLIC_NAV.map((n) => {
        const active = pathname === n.href;
        return (
          <li key={n.href} className="shrink-0">
            <Link
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "block rounded-full px-3 py-1.5 transition-colors",
                tone === "dark" ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
                active && (tone === "dark" ? "bg-white/10 text-white" : "bg-ink-100 font-semibold text-ink-900"),
              )}
            >
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
