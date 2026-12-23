import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { JoinWizard } from "@/components/onboarding/wizard";

export const metadata: Metadata = {
  title: "Join the demonstration",
  description: "Walk through joining as a fictional member. Nothing you type is sent to us.",
};

export default function JoinDemoPage() {
  return (
    <PublicPage>
      <PublicHero title="Join the demonstration" eyebrow="Sign-up checks (simulated)">
        <p>
          Walk through joining as it would work once the marketplace opens. Steps marked Planned are not part of signing up today, and the others
          ask for more than we do now. Nobody is asked for identity papers or bank statements. Everything here is fictional and stays in this browser.
        </p>
      </PublicHero>
      <div className="mx-auto max-w-4xl px-6 pb-16">
        <JoinWizard />
      </div>
    </PublicPage>
  );
}
