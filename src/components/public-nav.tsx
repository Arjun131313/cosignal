"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PUBLIC_NAV, isNavActive } from "@/lib/site-nav";
import { cx } from "./ui";

type Props = { className?: string };

/** Public site navigation. Small screens use MobileMenu instead. */
export function PublicNav(props: Props) {
  return (
    <Suspense fallback={<NavList {...props} tab={null} />}>
      <NavWithTab {...props} />
    </Suspense>
  );
}

function NavWithTab(props: Props) {
  const tab = useSearchParams().get("tab");
  return <NavList {...props} tab={tab} />;
}

function NavList({ className, tab }: Props & { tab: string | null }) {
  const pathname = usePathname();
  return (
    <ul className={cx("flex items-center gap-0.5 text-sm", className)}>
      {PUBLIC_NAV.map((n) => {
        const active = isNavActive(n.href, pathname, tab);
        return (
          <li key={n.href} className="shrink-0">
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
          </li>
        );
      })}
    </ul>
  );
}
