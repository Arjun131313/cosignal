import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { PHOTO_CREDITS } from "@/lib/marketplace/photo-credits";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Who took the photographs used on this site.",
};

export default function CreditsPage() {
  return (
    <PublicPage>
      <PublicHero title="Photo credits">
        <p>
          Photographs of buildings and rooms are from Unsplash and used under the Unsplash licence. They illustrate fictional developments: the
          places shown have no connection with this site.
        </p>
        <p>The portraits are computer-generated. The operators are fictional, so no real person stands in for one of them.</p>
      </PublicHero>
      <section className="wrap pb-16">
        <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {PHOTO_CREDITS.filter((c) => !c.file.startsWith("p-")).map((c) => (
            <li key={c.file} className="text-ink-700">
              <a href={`https://images.unsplash.com/photo-${c.unsplashId}`} className="underline underline-offset-2 hover:text-ink-900" rel="noopener noreferrer">
                {c.file.replace(/-/g, " ")}
              </a>{" "}
              by {c.photographer}
            </li>
          ))}
        </ul>
      </section>
    </PublicPage>
  );
}
