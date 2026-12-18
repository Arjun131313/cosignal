import { Suspense, type ReactNode } from "react";
import { AppHeader, AppHeaderShell } from "./app-header";
import { SiteFooter } from "./site-chrome";

export function MemberShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Suspense fallback={<AppHeaderShell />}>
        <AppHeader />
      </Suspense>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10 sm:py-12">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
