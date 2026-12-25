import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/site-chrome";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PublicPage>
      <section className="wrap py-20 sm:py-28">
        <p className="num text-sm font-medium text-ink-500">Error 404</p>
        <h1 className="font-display mt-3 text-[2.25rem] leading-[1.05] sm:text-[3.25rem]">Page not found</h1>
        <p className="mt-5 max-w-lg text-lg text-ink-600">The page may have moved, or you may not have access to it. Check the address, or carry on from one of these.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className={buttonClass()}>
            Go to the home page
          </Link>
          <Link href="/marketplace" className={buttonClass("secondary")}>
            Explore the marketplace
          </Link>
          <Link href="/support" className={buttonClass("secondary")}>
            Help centre
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
