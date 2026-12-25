import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { siteStatus } from "@/lib/site-status";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";

export const metadata: Metadata = { title: "Service status", description: "Whether accounts, sign-in and forms are working right now." };

async function Now() {
  const rows = await siteStatus();
  return (
    <dl className="divide-y divide-line border-y border-line">
      {rows.map((r) => (
        <div key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
          <dt className="font-semibold text-ink-900">{r.label}</dt>
          <dd className={r.state === "down" ? "font-semibold text-rust-700" : "text-ink-700"}>{r.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function StatusPage() {
  return (
    <PublicPage>
      <PublicHero title="Service status">
        <p>Checked just now, when you opened this page.</p>
      </PublicHero>
      <div className="wrap max-w-3xl pb-16">
        <Suspense fallback={<div className="h-60 animate-pulse rounded-[var(--radius-card)] bg-ink-100" role="status" aria-label="Checking" />}>
          <Now />
        </Suspense>
        <div className="mt-10">
          <InfoSection id="history" title="Past problems">
            <p>We do not publish a history of past problems yet.</p>
            <p>
              Something not working that says it is?{" "}
              <Link href="/contact" className="font-semibold text-ink-900 underline underline-offset-2">
                Tell us
              </Link>
              .
            </p>
          </InfoSection>
        </div>
      </div>
    </PublicPage>
  );
}
