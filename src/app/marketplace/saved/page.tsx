import type { Metadata } from "next";
import { PublicPage } from "@/components/site-chrome";
import { SavedView } from "@/components/market/saved-views";

export const metadata: Metadata = { title: "Saved (demonstration)" };

export default function SavedPage() {
  return (
    <PublicPage>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Saved</h1>
        <p className="mt-2 max-w-2xl text-ink-700">Operators you follow and developments you have favourited.</p>
        <div className="mt-8">
          <SavedView />
        </div>
      </div>
    </PublicPage>
  );
}
