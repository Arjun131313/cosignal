import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Back soon" };

/** Shown for every address while MAINTENANCE=on (src/proxy.ts). No links, because nothing else opens. */
export default function UnavailablePage() {
  return (
    <main id="main" className="wrap py-20 sm:py-28">
      <p className="font-display text-xl text-ink-900">{BRAND}</p>
      <h1 className="mt-6 font-display text-[2.25rem] leading-[1.05] text-ink-900 sm:text-[3.25rem]">We are working on the site</h1>
      <p className="mt-5 max-w-lg text-lg text-ink-600">It is closed for a short time. Your records are not affected, and anything already saved is still there. Please try again later.</p>
    </main>
  );
}
