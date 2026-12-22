import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { PageSkeleton } from "@/components/ui";
import { IntroductionsApp } from "@/components/introductions/introductions-app";

export const metadata: Metadata = {
  title: "Introductions (demonstration)",
  description: "See how an introduction between a fictional investor and operator would work, from first request to shared documents.",
};

export default function IntroductionsPage() {
  return (
    <PublicPage>
      <PublicHero title="Introductions, simulated">
        <p>
          Ask for an introduction, accept one, message the other side, read the documents, do your own checks and record the terms you agreed. Every
          person here is fictional and nothing leaves your browser.
        </p>
        <p>Real introductions are switched off until we have written specialist regulatory advice.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <Suspense fallback={<PageSkeleton label="Loading introductions" />}>
          <IntroductionsApp />
        </Suspense>
      </div>
    </PublicPage>
  );
}
