import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { JoinWizard } from "@/components/onboarding/wizard";

export const metadata: Metadata = { title: "Join the demonstration" };

export default function JoinDemoPage() {
  return (
    <PublicPage>
      <PublicHero title="Join the demonstration" eyebrow="Sign-up checks (simulated)">
        <p>
          Walk through the checks a capital investor or an operator completes before they can use the marketplace. Everything here is fictional and
          stays in this browser: nothing is sent, stored on our servers or paid for.
        </p>
      </PublicHero>
      <div className="mx-auto max-w-4xl px-6 pb-16">
        <JoinWizard />
      </div>
    </PublicPage>
  );
}
