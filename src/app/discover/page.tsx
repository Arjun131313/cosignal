import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { DiscoveryPreview } from "@/components/discovery-preview";
import { Card, Notice, SectionTitle } from "@/components/ui";
import { DiscoveryWaitlistForm } from "./forms";

export const metadata: Metadata = { title: "Discovery preview (not live)" };

const STAGES = [
  { t: "Record loans and confirm each step", d: "Both sides confirm every milestone. Delays and disputes stay on the record.", s: "Live" },
  { t: "Share a track record", d: "Operators share one link showing what lenders have confirmed, with gaps shown.", s: "Live for signed-in members" },
  { t: "Find lenders and operators, and raise finance", d: "Lenders browse operators by their confirmed record. Operators say what they are raising.", s: "Coming soon, if lawful" },
];

export default function DiscoverPage() {
  return (
    <PublicPage>
      <PublicHero title="Finding lenders and operators: a preview of what is not live yet">
        <p>
          The full idea: operators build a record their lenders have confirmed and, if a legal assessment allows it, use it to find new
          lenders, while lenders find operators by what they have actually repaid.
        </p>
      </PublicHero>

      <section className="mx-auto max-w-6xl px-6">
        <Notice kind="gated" title="Gated: coming soon, not live.">
          Finding lenders and operators through the site stays switched off until a specialist solicitor confirms in writing that it can be done
          lawfully. Promoting loans to the public is regulated in the UK. Everything in the preview below is fictional, and nothing you press in it
          is sent anywhere.
        </Notice>
      </section>

      <section aria-labelledby="stages-title" className="mx-auto max-w-6xl px-6 pt-12">
        <h2 id="stages-title" className="sr-only">
          How the service grows
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STAGES.map((st, i) => (
            <li key={st.t} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
              <p className="text-xs font-semibold text-ink-500">
                Stage {i + 1}: {st.s}
              </p>
              <h3 className="mt-2 font-semibold text-ink-900">{st.t}</h3>
              <p className="mt-1 text-sm text-ink-700">{st.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <DiscoveryPreview />
      </section>

      <section className="border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="font-display text-[1.95rem] leading-tight">What would stay the same</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-700">
              <li>We would never hold or move money, set rates, or decide who can lend or borrow.</li>
              <li>Every loan would be agreed privately, with each side&rsquo;s own solicitor.</li>
              <li>Records would still count only what both sides confirm, and delays and disputes would stay visible.</li>
              <li>
                Until then, you can already{" "}
                <Link href="/demo" className="font-semibold text-ink-900 underline underline-offset-2">
                  try a loan record
                </Link>{" "}
                and{" "}
                <Link href="/sample-profile" className="font-semibold text-ink-900 underline underline-offset-2">
                  see a sample track record
                </Link>
                .
              </li>
            </ul>
          </div>
          <Card>
            <SectionTitle>Hear if it opens</SectionTitle>
            <DiscoveryWaitlistForm />
          </Card>
        </div>
      </section>
    </PublicPage>
  );
}
