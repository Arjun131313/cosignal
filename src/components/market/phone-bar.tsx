"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Building2, GitCompareArrows, Heart, Users } from "lucide-react";
import { tabFromParams } from "@/lib/marketplace/params";
import { useSaved } from "./saved-store";
import { cx } from "../ui";

const BAR = "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden";

type Here = "operators" | "developments" | "shortlist" | "compare" | null;

/** The four places a visitor goes back to, always under the thumb. Phones and tablets only. */
export function BottomNav() {
  return (
    <Suspense fallback={<Bar here={null} />}>
      <LiveBar />
    </Suspense>
  );
}

function LiveBar() {
  const path = usePathname();
  const params = useSearchParams();
  const here: Here =
    path === "/marketplace" ? tabFromParams(Object.fromEntries(params)) : path === "/marketplace/saved" ? "shortlist" : path === "/marketplace/compare" ? "compare" : null;
  return <Bar here={here} />;
}

function Bar({ here }: { here: Here }) {
  const s = useSaved();
  const saved = s.operators.length + s.developments.length;
  const comparing = s.compare.length + s.compareDevs.length;
  const items = [
    { key: "operators", href: "/marketplace", label: "Operators", Icon: Users, n: 0 },
    { key: "developments", href: "/marketplace?tab=developments", label: "Developments", Icon: Building2, n: 0 },
    { key: "shortlist", href: "/marketplace/saved", label: "Shortlist", Icon: Heart, n: saved },
    { key: "compare", href: "/marketplace/compare", label: "Compare", Icon: GitCompareArrows, n: comparing },
  ] as const;
  return (
    <nav aria-label="Marketplace" data-phone-bar className={BAR}>
      <ul className="mx-auto grid h-[4.25rem] max-w-xl grid-cols-4">
        {items.map(({ key, href, label, Icon, n }) => (
          <li key={key}>
            <Link href={href} aria-current={here === key ? "page" : undefined} className={cx("flex h-full flex-col items-center justify-center gap-1 text-[0.8125rem] font-medium", here === key ? "text-teal-700" : "text-ink-600")}>
              <span className="relative">
                <Icon size={22} strokeWidth={here === key ? 2.3 : 1.8} aria-hidden="true" />
                {n > 0 && (
                  <span className="num absolute -right-2.5 -top-1.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-ink-900 px-1 text-[0.6875rem] font-semibold leading-none text-white">
                    {n}
                  </span>
                )}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** On a profile or a project the bar holds its actions instead. */
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div role="group" aria-label="Actions" data-phone-bar className={BAR}>
      <div className="wrap flex h-[4.25rem] items-center gap-2">{children}</div>
    </div>
  );
}
