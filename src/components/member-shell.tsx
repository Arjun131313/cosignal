import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LEGAL_PUBLISHED } from "@/lib/legal/published";
import { BRAND } from "@/lib/brand";
import { AppHeader, MemberTabs } from "./app-header";

/** Frame for signed-in pages: side menu on the left, the page beside it. */
export function MemberShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <Suspense fallback={<div className="h-14 border-b border-line bg-paper lg:h-dvh lg:border-b-0 lg:border-r" aria-hidden="true" />}>
        <AppHeader />
      </Suspense>
      <div className="flex min-w-0 flex-col lg:min-h-dvh">
        <main id="main" className="mx-auto w-full max-w-[72rem] flex-1 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Suspense fallback={null}>
            <MemberTabs />
          </Suspense>
          {children}
        </main>
        <footer className="mt-10 border-t border-line text-xs leading-relaxed text-ink-600">
          <div className="mx-auto flex max-w-[72rem] flex-wrap items-start justify-between gap-x-10 gap-y-3 px-5 py-6 sm:px-8 lg:px-10">
            <p className="max-w-[60ch]" data-testid="disclaimer">
              {BRAND} is a record-keeping service. We never hold or move money, and we do not give financial advice. Lending to property projects can lose some or all of the
              money lent.
            </p>
            <p className="flex gap-5">
              {[
                ["/trust", "Trust Centre"],
                ["/support", "Help centre"],
                ["/contact", "Contact"],
                ...(LEGAL_PUBLISHED ? [["/privacy", "Privacy"], ["/terms", "Terms"]] : []),
              ].map(([href, label]) => (
                <Link key={href} href={href} className="font-medium text-ink-700 underline-offset-4 hover:text-ink-900 hover:underline">
                  {label}
                </Link>
              ))}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
