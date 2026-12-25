import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "How usable this site is, what we have tested and what we have not.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function AccessibilityPage() {
  return (
    <PublicPage>
      <PublicHero title="Accessibility">
        <p>We want everyone to be able to use this site. We aim for level AA of the Web Content Accessibility Guidelines, version 2.2.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="works" title="What should work">
          <Bullets
            items={[
              "Every page with a keyboard alone, with the current item clearly outlined.",
              "Text made larger, and screens from 320 pixels wide.",
              "Meaning that does not rely on colour. Every coloured label also has words.",
              "Less movement, if your device asks for it.",
            ]}
          />
        </InfoSection>
        <InfoSection id="tested" title="What we have tested">
          <p>Automated tests run on the public pages each time we change them. They find some problems, not all. Nobody who uses a screen reader every day has tested the site yet, and we do not claim that it fully meets the guidelines.</p>
        </InfoSection>
        <InfoSection id="known" title="Known problems">
          <Bullets
            items={[
              "The map cannot be used fully with a screen reader. The same projects are in the list beside it.",
              "PDFs that members upload may not be readable by a screen reader.",
            ]}
          />
        </InfoSection>
        <InfoSection id="tell" title="Tell us about a problem">
          <p><Link href="/contact" className={link}>Write to us</Link> with the page and what went wrong. If you need something in another form, ask.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
