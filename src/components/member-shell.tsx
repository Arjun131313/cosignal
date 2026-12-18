import { Suspense, type ReactNode } from "react";
import { AppHeader, AppHeaderShell } from "./app-header";
import { SiteFooter } from "./site-chrome";

export function MemberShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <Suspense fallback={<AppHeaderShell />}>
        <AppHeader />
      </Suspense>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
