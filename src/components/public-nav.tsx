"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PUBLIC_NAV, isNavActive } from "@/lib/site-nav";
import { cx } from "./ui";

type Props = { className?: string; tone?: "light" | "dark" };

/** Public site navigation. On small screens it becomes a scrolling row under the logo. */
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

function NavList({ className, tone = "light", tab }: Props & { tab: string | null }) {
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
                "block rounded-md px-3 py-1.5 transition-colors",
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
