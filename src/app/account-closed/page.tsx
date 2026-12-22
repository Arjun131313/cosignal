import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";

export const metadata: Metadata = { title: "Account closed", robots: { index: false } };

export default function AccountClosedPage() {
  return (
    <PublicPage>
      <PublicHero title="Your account is closed" eyebrow="Your account">
        <p>You have been signed out and can no longer sign in with this account. Loan records you shared with someone else are kept for them, and show “Former member” in place of your name.</p>
      </PublicHero>
    </PublicPage>
  );
}
