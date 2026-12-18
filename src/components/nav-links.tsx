"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

/** Header navigation that marks the section you are in. */
export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      {items.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={active(n.href) ? "page" : undefined}
          className={cx(
            "relative rounded-md px-2.5 py-1.5 text-ink-700 hover:bg-ink-100 hover:text-ink-900",
            active(n.href) && "font-semibold text-ink-900 after:absolute after:inset-x-2.5 after:-bottom-[13px] after:h-0.5 after:rounded-full after:bg-ink-900",
          )}
        >
          {n.label}
        </Link>
      ))}
    </>
  );
}
