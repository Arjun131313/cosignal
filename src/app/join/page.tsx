import type { Metadata } from "next";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { getSession } from "@/lib/session";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Card } from "@/components/ui";
import { JoinInvitation } from "./invitation";

export const metadata: Metadata = { title: "Accept your invitation", referrer: "no-referrer", robots: { index: false } };

async function Invitation() {
  const session = await getSession();
  return <JoinInvitation signedInAs={session?.ctx.email ?? null} />;
}

export default function JoinPage() {
  return (
    <PublicPage>
      <PublicHero title="Accept your invitation">
        <p>Opening this page does not use your invitation up. A {BRAND} account lets you record loans you have already agreed. Finding other members is a demonstration for now.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-xl">
          <Card>
            <Suspense fallback={<p className="text-ink-600">Loading…</p>}>
              <Invitation />
            </Suspense>
          </Card>
        </div>
      </div>
    </PublicPage>
  );
}
