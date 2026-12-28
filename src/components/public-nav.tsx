"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PUBLIC_NAV, isNavActive } from "@/lib/site-nav";
import { BrowseMenu } from "./browse-menu";
import { cx } from "./ui";

/** Public site navigation. Small screens use MobileMenu instead. */
export function PublicNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <ul className={cx("flex items-center gap-0.5 text-sm", className)}>
      {PUBLIC_NAV.map((n) => {
        const active = isNavActive(n.href, pathname);
        return (
          <li key={n.href} className="flex shrink-0 items-center">
            <Link
              href={n.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "block rounded-lg px-3 py-1.5 transition-colors",
                "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
                active && "bg-ink-100 font-medium text-ink-900",
              )}
            >
              {n.label}
            </Link>
            {n.href === "/marketplace" && <BrowseMenu />}
          </li>
        );
      })}
    </ul>
  );
}
