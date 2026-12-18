import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { isSupabaseConfigured } from "@/lib/env";
import type { MilestoneStatus } from "@/lib/database.types";
import { PublicPage } from "@/components/site-chrome";
import { DashboardPreview } from "@/components/dashboard-preview";
import { SetupNotice } from "@/components/setup-notice";
import { KeySlot, StatusPill, TwoKeys } from "@/components/deal-ui";
import { buttonClass } from "@/components/ui";

type Pos = "confirm" | "dispute" | null;

// A fictional record. The last confirmed row is where the one animation plays:
// the investor's key turns and the seal closes.
const EXAMPLE: { step: string; op: Pos; inv: Pos; status: MilestoneStatus; animate?: boolean }[] = [
  { step: "Loan terms privately agreed", op: "confirm", inv: "confirm", status: "both" },
  { step: "External legal agreements signed", op: "confirm", inv: "confirm", status: "evidence" },
  { step: "Funds transferred independently", op: "confirm", inv: "confirm", status: "evidence" },
  { step: "Property project started", op: "confirm", inv: "confirm", status: "both", animate: true },
  { step: "Building works milestones reached", op: "confirm", inv: null, status: "one_party" },
  { step: "Capital and interest repaid", op: null, inv: null, status: "pending" },
];

const STEPS = [
  { t: "Record the loan you agreed", d: "An operator or a lender writes down the terms as they understand them. Nothing is arranged or paid through us." },
  { t: "Send the other side a code", d: "They join with a one-time code and record the terms as they understand them. If the two differ, the record says so." },
  { t: "Confirm each step together", d: "From funds sent to capital and interest repaid, a step counts only when both of you confirm it. Disputes and delays stay on the record." },
];

const CHECKS = [
  { t: "Company checked", d: "Company status, officers, insolvency history and charges, read from Companies House.", l: "Public records can be out of date. It is not an audit of the business." },
  { t: "Identity checked (planned)", d: "A specialist identity provider would match a photo ID to a live selfie.", l: "Says nothing about creditworthiness or honesty." },
  { t: "Proof of funds (planned, gated)", d: "Would only be added if our legal assessment allows it. A specialist provider would confirm the cash available on the check date fell within a range.", l: "Operators never see the documents. Funds may since have been spent or committed." },
];

const VISION = [
  { t: "Track existing loans and confirm milestones", d: "Both sides confirm each step. Disputes and delays are recorded and stay.", s: "Live", live: true },
  { t: "Build and share a track record", d: "One link showing every recorded loan, which ones lenders confirmed, and the gaps.", s: "Live for signed-in members", live: true },
  { t: "Find private lenders, discover operators, raise finance", d: "Switched on only once a specialist solicitor confirms in writing it can be done lawfully.", s: "Coming soon, if lawful", live: false },
];

function ExampleLedger() {
  return (
    <figure className="rounded-[var(--radius-card)] border border-line bg-white" aria-label="Example loan record (fictional)">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
        <span className="font-semibold">Six-bed HMO conversion</span>
        <span className="text-xs text-ink-500">Example record, fictional</span>
      </figcaption>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-ink-500">
            <th scope="col" className="px-5 pb-1 pt-3 font-medium">Step</th>
            <th scope="col" className="hidden px-2 pb-1 pt-3 font-medium sm:table-cell">
              <span className="sr-only">Keys: </span>Operator, lender
            </th>
            <th scope="col" className="px-5 pb-1 pt-3 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {EXAMPLE.map((r) => (
            <tr key={r.step} className="border-t border-line/70 first:border-t-0">
              <th scope="row" className="px-5 py-2.5 sm:min-w-[10rem] text-left font-normal text-ink-800">
                {r.step}
              </th>
              <td className="hidden px-2 py-2.5 sm:table-cell">
                <TwoKeys operator={r.op} investor={r.inv} animate={r.animate} />
              </td>
              <td className="px-5 py-2.5 text-right [&>span]:whitespace-normal sm:[&>span]:whitespace-nowrap">
                <StatusPill status={r.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-5 py-3 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1.5"><KeySlot position="confirm" className="h-4 w-4" /> Confirmed</span>
        <span className="inline-flex items-center gap-1.5"><KeySlot position="dispute" className="h-4 w-4" /> Disputed</span>
        <span className="inline-flex items-center gap-1.5"><KeySlot position={null} className="h-4 w-4" /> Not yet</span>
      </div>
    </figure>
  );
}

export default function Landing() {
  const configured = isSupabaseConfigured();
  return (
    <PublicPage>
      <>
        {!configured && (
          <div className="mx-auto max-w-6xl px-6">
            <SetupNotice />
          </div>
        )}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1fr_1.08fr] lg:pt-20">
          <div>
            <h1 className="font-display text-[2.44rem] leading-[1.05] text-ink-900 sm:text-[3.05rem] lg:text-[3.8rem]">Private property loans, recorded and confirmed by both sides.</h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-700">
              {BRAND} records private property loans agreed between operators and lenders. Each milestone, from funds sent to capital and interest
              repaid, counts only when <strong className="font-semibold text-ink-900">both</strong> parties confirm it. Over time that becomes a track
              record operators can share.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/demo" className={buttonClass("primary")}>
                Try the demo, no account needed
              </Link>
              <Link href="/sample-profile" className={buttonClass("secondary")}>
                See a sample track record
              </Link>
            </div>
            <p className="mt-6 max-w-[34rem] text-sm text-ink-500">
              We never hold or move money, set rates, arrange loans or give advice. Members agree terms privately with their own solicitors.
            </p>
          </div>
          <ExampleLedger />
        </section>

        <section id="how" className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="font-display text-[1.95rem] leading-tight">How it works</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.t} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-900 text-sm font-semibold text-white">{i + 1}</span>
                    {i < STEPS.length - 1 && <span className="hidden h-px flex-1 bg-line md:block" aria-hidden="true" />}
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{s.t}</h3>
                  <p className="mt-2 max-w-sm text-ink-700">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="vision-title" className="mx-auto max-w-6xl px-6 pt-20">
          <div className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
            <h2 id="vision-title" className="font-display text-[1.95rem] leading-tight">
              Where this is going
            </h2>
            <p className="text-ink-700">
              The aim is a place where operators find private lenders and lenders discover operators, judged on what they have actually repaid.
              Each part is switched on only if a legal assessment allows it.
            </p>
          </div>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {VISION.map((v) => (
              <li key={v.t} className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                <p className={v.live ? "text-xs font-semibold text-signal-700" : "text-xs font-semibold text-amber-700"}>{v.s}</p>
                <h3 className="mt-2 font-semibold text-ink-900">{v.t}</h3>
                <p className="mt-1 text-sm text-ink-700">{v.d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm">
            <Link href="/discover" className="font-semibold text-ink-900 underline underline-offset-2">
              See the discovery preview
            </Link>{" "}
            <span className="text-ink-500">(fictional, not live)</span>
          </p>
        </section>

        <section aria-labelledby="preview-title" className="mx-auto max-w-6xl px-6 pt-20">
          <div className="mb-8 grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
            <h2 id="preview-title" className="font-display text-[1.95rem] leading-tight">
              Over time, the records become a track record
            </h2>
            <p className="text-ink-700">
              Operators will be able to share one link showing every loan they have recorded, which ones lenders confirmed, and what is still due. Gaps are shown, not
              hidden.
            </p>
          </div>
          <DashboardPreview />
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Link href="/for-operators" className="group rounded-[var(--radius-card)] border border-line bg-white p-5 hover:border-ink-300">
              <span className="block font-semibold text-ink-900 group-hover:underline group-hover:underline-offset-2">For property operators</span>
              <span className="mt-1 block text-sm text-ink-700">Build a record your lenders have signed off, and share it with one link.</span>
            </Link>
            <Link href="/for-lenders" className="group rounded-[var(--radius-card)] border border-line bg-white p-5 hover:border-ink-300">
              <span className="block font-semibold text-ink-900 group-hover:underline group-hover:underline-offset-2">For private lenders</span>
              <span className="mt-1 block text-sm text-ink-700">Confirm each step of the loans you made, and keep the full history. Free.</span>
            </Link>
          </div>
        </section>

        <section id="checks" className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="font-display text-[1.95rem] leading-tight">What our checks mean, and what they do not</h2>
              <p className="mt-4 text-ink-700">Every badge names what was checked, when, and its limits. None is a credit check, a guarantee of funds or a recommendation.</p>
            </div>
            <dl className="divide-y divide-line border-y border-line">
              {CHECKS.map((c) => (
                <div key={c.t} className="grid gap-2 py-5 sm:grid-cols-[11rem_1fr] sm:gap-6">
                  <dt className="font-semibold">{c.t}</dt>
                  <dd>
                    <p className="text-ink-800">{c.d}</p>
                    <p className="mt-1.5 text-sm text-ink-500">
                      <span className="font-semibold text-ink-700">Limit:</span> {c.l}
                    </p>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </>
    </PublicPage>
  );
}
