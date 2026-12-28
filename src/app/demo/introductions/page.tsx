import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton } from "@/components/ui";
import { IntroductionsApp } from "@/components/introductions/introductions-app";

export const metadata: Metadata = {
  title: "Introductions (demonstration)",
  description: "See how an introduction between a fictional investor and operator would work, from first request to shared documents.",
};

export default function IntroductionsPage() {
  return (
    <PublicPage>
      <header className="wrap pb-6 pt-8 lg:pt-10">
        <h1 className="font-display text-[2rem] leading-[1.1] text-ink-900 sm:text-[2.25rem]">Introductions, simulated</h1>
        <p className="mt-2 max-w-[75ch] text-ink-600">
          Ask, answer, talk, read the papers and record what you agreed. Everybody here is fictional and nothing leaves your browser. Real introductions are switched off until we have written specialist regulatory advice.
        </p>
      </header>
      <div className="wrap pb-16">
        <Suspense fallback={<PageSkeleton label="Loading introductions" />}>
          <IntroductionsApp />
        </Suspense>
      </div>
    </PublicPage>
  );
}
