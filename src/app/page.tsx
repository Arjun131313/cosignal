import Link from "next/link";
import { ArrowRight, CheckCheck, FileLock2, History, Scale, ShieldCheck, Users } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { isSupabaseConfigured } from "@/lib/env";
import { PublicHeader, SiteFooter, TestVersionRibbon } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { buttonClass } from "@/components/ui";

const EXAMPLE: [string, string, string][] = [
  ["Loan terms privately agreed", "Confirmed by both parties", "bg-signal-50 text-signal-700"],
  ["External legal agreements signed", "Evidence provided", "bg-signal-50 text-signal-700"],
  ["Funds transferred independently", "Evidence provided", "bg-signal-50 text-signal-700"],
  ["Property project commenced", "Confirmed by both parties", "bg-signal-50 text-signal-700"],
  ["Construction milestones achieved", "Confirmed by one party", "bg-amber-50 text-amber-700"],
  ["Capital and interest repaid", "Pending", "bg-ink-100 text-ink-700"],
];

export default function Landing() {
  const configured = isSupabaseConfigured();
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <TestVersionRibbon />
      <PublicHeader />
      <main id="main">
        {!configured && (
          <div className="mx-auto max-w-6xl px-6">
            <SetupNotice />
          </div>
        )}
        <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-8 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-700 ring-1 ring-line">
              <span className="h-1.5 w-1.5 rounded-full bg-signal-600" /> For UK property operators and the people who lend to them
            </p>
            <h1 className="font-display text-4xl leading-tight text-ink-900 sm:text-5xl lg:text-6xl">A track record both sides have signed off.</h1>
            <p className="mt-5 max-w-xl text-lg text-ink-700">
              {BRAND} records private property loans you have already agreed elsewhere. Each milestone, from funds sent to capital and interest
              repaid, counts only when <strong>both</strong> parties confirm it. Delays and disputes stay on the record.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sign-up" className={buttonClass("primary")}>
                Create an account <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/sign-in" className={buttonClass("secondary")}>
                Sign in
              </Link>
            </div>
            <p className="mt-6 max-w-xl text-sm text-ink-500">
              We never hold or move money, set rates, arrange loans or give advice. Members agree terms privately with their own solicitors.
            </p>
          </div>

          <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_30px_60px_-30px_rgba(14,26,43,0.35)]" aria-label="Example milestone record">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-wide text-ink-500">Example record (fictional)</div>
                <div className="font-display text-lg">Six-bed HMO conversion</div>
              </div>
            </div>
            <ol className="space-y-2.5">
              {EXAMPLE.map(([label, status, cls]) => (
                <li key={label} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-sm">
                  <span>{label}</span>
                  <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{status}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-ink-500">If the two sides disagree, the stage shows as Disputed. It is never marked complete automatically.</p>
          </div>
        </section>

        <section id="how" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-display text-3xl">How it works</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                { icon: <Users />, t: "Invite the other side", d: "An operator or investor records a loan they have already agreed and invites the other party. Both must accept." },
                { icon: <CheckCheck />, t: "Two keys for every fact", d: "Ten stages, from introduction to repayment. Each one needs both confirmations, with evidence if you have it." },
                { icon: <History />, t: "A record that cannot be edited away", d: "Repayments, delays and defaults build a permanent track record. Operators can reply, but cannot delete." },
              ].map((x) => (
                <div key={x.t}>
                  <div className="mb-3 inline-flex rounded-xl bg-paper p-2.5 text-ink-900" aria-hidden="true">
                    {x.icon}
                  </div>
                  <h3 className="font-semibold">{x.t}</h3>
                  <p className="mt-1 text-ink-700">{x.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="checks" className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-display text-3xl">What our checks mean, and what they do not</h2>
          <p className="mt-2 max-w-2xl text-ink-700">
            Every badge names what was checked, when, and its limits. None is a credit check, a guarantee of funds or a recommendation.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              { icon: <ShieldCheck />, t: "Identity checked (coming later)", d: "A specialist identity provider matched a photo ID to a live selfie.", l: "Does not tell you anything about creditworthiness or honesty." },
              { icon: <FileLock2 />, t: "Proof of funds verified (coming later)", d: "A specialist provider confirms the cash available on the verification date fell within the range shown. Valid for 90 days.", l: "Operators never see the documents. Funds may since have been spent or committed." },
              { icon: <Scale />, t: "Company checked", d: "Company status, officers, insolvency history and charges read from Companies House.", l: "Public records can be out of date. It is not an audit of the business." },
            ].map((b) => (
              <div key={b.t} className="rounded-2xl border border-line bg-white p-5">
                <div className="mb-2 text-ink-700" aria-hidden="true">
                  {b.icon}
                </div>
                <h3 className="font-semibold">{b.t}</h3>
                <p className="mt-1 text-sm text-ink-700">{b.d}</p>
                <p className="mt-2 text-sm text-ink-500">
                  <strong className="font-medium text-ink-700">Limit:</strong> {b.l}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
