import { PublicHeader, SiteFooter, TestVersionRibbon } from "@/components/site-chrome";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <TestVersionRibbon />
      <PublicHeader />
      <main id="main" className="mx-auto w-full max-w-md flex-1 px-6 pb-16 pt-6">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
