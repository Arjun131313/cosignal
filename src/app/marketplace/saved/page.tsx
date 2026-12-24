import type { Metadata } from "next";
import { PublicPage } from "@/components/site-chrome";
import { SavedView } from "@/components/market/saved-views";

export const metadata: Metadata = {
  title: "Saved (demonstration)",
  description: "The fictional operators and developments you saved in the demonstration marketplace.",
};

export default function SavedPage() {
  return (
    <PublicPage>
      <div className="wrap py-8">
        <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Saved</h1>
        <p className="mt-2 max-w-2xl text-ink-700">Your searches, the operators you follow and the developments you have favourited.</p>
        <div className="mt-8">
          <SavedView />
        </div>
      </div>
    </PublicPage>
  );
}
