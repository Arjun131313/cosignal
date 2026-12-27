import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NoticeDetails } from "@/components/email-list";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { buttonClass } from "@/components/ui";
import { listOwner, openList } from "@/lib/email-list-open";

export const metadata: Metadata = { title: "Privacy and the email list", description: "Who holds your email address when you join our list, and how we use it.", robots: { index: false } };

/** The email list only. The privacy notice for members is /privacy, and is not published yet. */
async function Notice() {
  const [open, owner] = [await openList(), listOwner()];
  if (!owner) return <p className="text-ink-700">The email list is not open, and we are not adding anybody to it at the moment.</p>;
  return (
    <>
      {/* People already on the list still need to know who has their address after it closes. */}
      {!open && <p className="mb-8 text-ink-700">The list is closed to new people at the moment.</p>}
      <NoticeDetails owner={owner} className="max-w-[44rem] gap-6" />
      <Link href="/launch#join" className={buttonClass("secondary", "lg", "mt-9")}>
        Back to the email list
      </Link>
    </>
  );
}

export default function ListPrivacyPage() {
  return (
    <PublicPage>
      <PublicHero title="Privacy and the email list">
        <p>Who holds your email address, and how we use it. This covers our email list only.</p>
      </PublicHero>
      <div className="wrap min-h-64 pb-16">
        <Suspense fallback={<div className="h-64 max-w-[44rem] animate-pulse rounded-[var(--radius-card)] bg-ink-100" role="status" aria-label="Loading" />}>
          <Notice />
        </Suspense>
        <p className="mt-9 font-semibold text-ink-900">Capital at risk</p>
      </div>
    </PublicPage>
  );
}
