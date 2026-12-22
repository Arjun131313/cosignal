import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { isSupabaseConfigured } from "@/lib/env";
import { FOUNDING_PLACES, PLANS } from "@/lib/pricing";
import { PROPOSITION } from "@/lib/proposition";
import { JourneySteps } from "@/components/proposition";
import { DEVELOPMENTS, OPERATORS, averageRating, compactPounds, operatorBySlug, verificationLevel } from "@/lib/marketplace";
import { PublicPage } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { Avatar, Photo, Stars } from "@/components/market/primitives";
import { MarketplaceTeaser } from "@/components/market/home-teaser";
import { RecordWindow } from "@/components/market/record-window";
import { TwoKeys } from "@/components/two-keys";
import { buttonClass, cx } from "@/components/ui";
import { DiscoveryWaitlistForm } from "./discover/forms";

/** Clean records and difficult ones, side by side. Phones show the three in PHONE_OPERATORS, still a mix of both. */
const FEATURED_OPERATORS = ["fernhollow", "larchmere", "ashgrove-vale", "harbourline", "brackenwold"];
const PHONE_OPERATORS = ["fernhollow", "harbourline", "brackenwold"];

/** Built in the signed-in product. It runs on made-up companies until the site is connected to live Companies House data. */
const OPERATOR_CHECKS = ["Company status", "Current officers", "Insolvency history", "Whether any charges are registered"];
/** Not built. Shown only under a "planned" heading. */
const PLANNED_OPERATOR_CHECKS = ["Identity", "Other directorships", "Project evidence", "Repayment evidence", "References", "Charges compared with recorded loans"];
const INVESTOR_CHECKS = ["Identity", "Email and phone", "Country of residence", "Declared capital", "Proof of funds", "Preferences", "Investor category (self-declared)"];

const PROTECTIONS = [
  "Two-step sign-in for operators and staff",
  "Members see only their own records, enforced in the database",
  "An audit log of every significant action that cannot be edited",
  "Reviews only from the other side of a confirmed loan",
  "We never hold or move money",
];

const TIERS = [
  { op: true, inv: false, dot: "bg-ink-400", title: "Self-reported", text: "The operator entered it. Nobody else has confirmed it, so it never counts towards a repayment record." },
  { op: true, inv: true, dot: "bg-signal-600", title: "Confirmed by both sides", text: "The operator and the investor each confirmed it on their own account. If they disagree, it shows as disputed." },
  { op: true, inv: true, dot: "bg-sky-600", title: "Independently verified", text: "Checked against a separate source, and we say which one and when. Today only company details are checked this way. Checking loans against documents is planned." },
];

const FAQ = [
  {
    q: "Is this live?",
    a: "Not yet. The marketplace runs in demonstration mode with fictional operators, developments and figures. Introductions and investment are switched off for real users until specialist regulatory advice says how they can be offered lawfully.",
  },
  {
    q: `Does ${BRAND} lend, hold money or set rates?`,
    a: "No. We never hold or move money, set or show interest rates, or sign agreements. Investors and operators agree terms privately with their own advisers.",
  },
  {
    q: "What stops an operator making up a track record?",
    a: "Figures are split by how we know them. Loans count as confirmed only when the investor confirms them on their own account. Loans where the two sides may be connected go to a staff review, and reviews come only from the other side of a loan both confirmed as repaid. Comparing registered charges with recorded loans is planned.",
  },
  {
    q: "Can operators see my financial documents?",
    a: "No. Before any live introduction, proof of funds and identity documents would go to a specialist provider; today those checks are simulated. Operators see only that a check passed, never the documents, balances or account details.",
  },
  {
    q: "Who can invest?",
    a: "Before anything goes live we will take legal advice on who can be shown opportunities, which is likely to involve eligibility checks such as high net worth or sophisticated investor status. Lending to property projects can lose some or all of your money.",
  },
  {
    q: "How much does it cost?",
    a: `Free for capital investors. Operators pay a flat monthly fee from £40 for the first ${FOUNDING_PLACES}. No commission and no completion fees.`,
  },
];

export default function Home() {
  const configured = isSupabaseConfigured();
  const repaidBoth = OPERATORS.reduce((s, o) => s + o.repaid.both, 0);
  const repaidVerified = OPERATORS.reduce((s, o) => s + o.repaid.verified, 0);

  return (
    <PublicPage>
      {/* Hero: the promise, then the product itself over a British street. */}
      <section className="relative overflow-hidden">
        <div className="wrap grid gap-x-16 pb-12 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:pb-14 lg:pt-20">
          <h1 className="font-display text-[2.6rem] leading-[1] text-ink-900 sm:text-[3.6rem] lg:row-span-2 lg:text-[4.4rem]">{PROPOSITION.headline}</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600 lg:mt-0 lg:self-end">{PROPOSITION.lede}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/marketplace" className={buttonClass("primary", "lg")}>
              Explore the marketplace
            </Link>
            <Link href="/for-operators" className={buttonClass("secondary", "lg")}>
              I&rsquo;m an operator
            </Link>
            <p className="w-full text-ink-600">
              Already have private lenders?{" "}
              <Link href="/for-operators#today" className="font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
                See what works for your own loans today
              </Link>
            </p>
          </div>
        </div>
        <div className="relative">
          <div className="absolute inset-x-0 bottom-0 top-16 [mask-image:linear-gradient(to_bottom,transparent,black_45%)]" aria-hidden="true">
            <Photo stem="hero-roofs" alt="" size="lg" priority sizes="100vw" className="object-[50%_70%]" />
          </div>
          <div className="wrap relative pb-14 sm:pb-20 lg:pb-28">
            <RecordWindow />
          </div>
        </div>
      </section>

      {!configured && (
        <div className="wrap pt-8">
          <SetupNotice />
        </div>
      )}

      {/* The demonstration in numbers, each with how it is counted. */}
      <section aria-label="The demonstration in numbers" className="border-b border-line">
        <dl className="wrap grid grid-cols-2 gap-x-8 gap-y-8 py-10 sm:py-12 lg:grid-cols-[1fr_1fr_1.4fr_1.6fr]">
          <Stat label="Operators" value={String(OPERATORS.length)} note="Every one fictional" />
          <Stat label="Developments" value={String(DEVELOPMENTS.length)} note="Every one fictional" />
          <Stat label="Repaid, confirmed by both" value={compactPounds(repaidBoth)} note="The operator and the investor each confirmed it" />
          <Stat label="Repaid, independently verified" value={compactPounds(repaidVerified)} note="Counted separately, and never added to the figure beside it" />
        </dl>
      </section>

      <section aria-labelledby="h-try" className="wrap py-12 sm:py-16 lg:py-28">
        <SectionHead id="h-try" title="Browse the marketplace" sub="Each listing shows the costs, the funding sought, loan to value, what happens if values fall, and the risks. Never a rate." />
        <MarketplaceTeaser />
      </section>

      <section aria-labelledby="h-ops" className="border-y border-line bg-paper py-12 sm:py-16 lg:py-28">
        <div className="wrap">
          <SectionHead
            id="h-ops"
            title="Compare operators on what happened"
            sub="Repayments, delays, defaults and disputes in one place. Nobody can delete the difficult ones."
            link={{ href: "/marketplace?tab=operators", label: "All operators" }}
          />
          <OperatorTable />
        </div>
      </section>

      <section id="how" aria-labelledby="h-how" className="wrap py-12 sm:py-16 lg:py-28">
        <SectionHead id="h-how" title="How it works" sub="From a first look to the final repayment, on one record." />
        <JourneySteps />
      </section>

      <section aria-labelledby="h-paths" className="wrap pb-12 sm:pb-16 lg:pb-28">
        <h2 id="h-paths" className="sr-only">
          Two ways in
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Pathway
            photo="living-window"
            who="For capital investors"
            title="Check an operator before you talk to them"
            points={["See which figures are claims and which are confirmed", "Every figure labelled self-reported, confirmed or verified", "Your documents and balances are never shown to operators"]}
            href="/for-lenders"
            cta="How it works for investors"
          />
          <Pathway
            photo="reno-scaffold"
            who="For operators and developers"
            title="Turn your track record into your strongest pitch"
            points={["A profile that shows how each figure is known, with before-and-after photos", "Show live developments and monthly updates", "Flat monthly fee. No commission, ever"]}
            href="/for-operators"
            cta="How it works for operators"
          />
        </div>
      </section>

      <section id="checks" aria-labelledby="h-checks" className="border-y border-line bg-paper py-12 sm:py-16 lg:py-28">
        <div className="wrap">
          <SectionHead id="h-checks" title="Every figure says how we know it" sub="Three kinds of figure, shown beside every number and never blended into one total." />
          <ul className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line lg:grid-cols-3">
            {TIERS.map((t) => (
              <li key={t.title} className="bg-white p-6 sm:p-8">
                {t.inv ? <TwoKeys op inv size="lg" verified={t.dot === "bg-sky-600"} /> : <SelfKey />}
                <h3 className="mt-6 flex items-center gap-2 text-lg font-semibold text-ink-900">
                  <span className={cx("h-2.5 w-2.5 rounded-full", t.dot)} aria-hidden="true" />
                  {t.title}
                </h3>
                <p className="mt-2 leading-relaxed text-ink-600">{t.text}</p>
              </li>
            ))}
          </ul>

          <h3 className="font-display mt-16 max-w-2xl text-2xl text-ink-900">What we check, and what each check doesn&rsquo;t tell you</h3>
          <p className="mt-2 max-w-2xl text-ink-600">No check is a credit check, a guarantee or an audit. Nobody can pay for a better result.</p>
          <div className="mt-8 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            <CheckList title="Operators, from Companies House" items={OPERATOR_CHECKS} note="Tested with made-up companies so far, not yet connected to live Companies House data. It does not confirm who someone is or how good their projects are." />
            <CheckList title="Operators, planned" items={PLANNED_OPERATOR_CHECKS} planned note="Simulated in the demonstration. We do not do these checks today." />
            <CheckList title="Investors, before any introduction" items={INVESTOR_CHECKS} planned note="Planned, and simulated today. A specialist provider would hold the documents. Operators only ever see that a check passed." />
            <CheckList title="The record itself" items={PROTECTIONS} wide />
          </div>
        </div>
      </section>

      <section aria-labelledby="h-price" className="wrap py-12 sm:py-16 lg:py-28">
        <SectionHead id="h-price" title="Free for investors. A flat fee for operators." sub="No commission. No completion fees. No paying for a better score." link={{ href: "/pricing", label: "Full pricing" }} />
        <ul className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2">
          {PLANS.filter((p) => p.available === "now").map((p) => (
            <li key={p.id} className={cx("p-6", p.id === "founding" ? "bg-ink-900 text-white" : "bg-white")}>
              <p className="text-sm font-medium">{p.name}</p>
              <p className="num font-display mt-6 text-[2rem] leading-none">
                {p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds}`}
                {p.monthlyPounds > 0 && <span className={cx("text-sm font-normal tracking-normal", p.id === "founding" ? "text-white/75" : "text-ink-600")}> a month</span>}
              </p>
              <p className={cx("mt-3 text-sm leading-snug", p.id === "founding" ? "text-white/80" : "text-ink-600")}>{p.id === "founding" ? `First ${FOUNDING_PLACES} operators. Your price stays at £40 while you stay subscribed.` : p.who}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="h-faq" className="border-t border-line py-12 sm:py-16 lg:py-28">
        <div className="wrap grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_2fr]">
          <div className="self-start">
            <h2 id="h-faq" className="font-display text-[2rem] leading-[1.08] text-ink-900 sm:text-[2.6rem]">
              Questions
            </h2>
            <p className="mt-3 text-ink-600">
              More answers are in the{" "}
              <Link href="/trust" className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
                Trust Centre
              </Link>
              .
            </p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium text-ink-900 [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Plus size={20} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
                </summary>
                <p className="max-w-2xl pb-6 leading-relaxed text-ink-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="regulation" aria-labelledby="h-reg" className="relative overflow-hidden bg-night text-white">
        <div className="absolute inset-0" aria-hidden="true">
          <Photo stem="dusk-valley" size="lg" sizes="100vw" alt="" className="opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-night via-night/75 to-night/25" />
        </div>
        <div className="wrap relative grid gap-12 py-20 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:py-28">
          <div>
            <h2 id="h-reg" className="font-display text-[2.1rem] leading-[1.05] sm:text-[3rem]">
              Built in the open. Introductions are switched off for real users.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">
              Introducing investors to property borrowers can be a regulated activity in the UK. Until a specialist solicitor has advised in writing, every
              operator, development and figure in the marketplace is fictional. Loan records, two-key milestones and messages already work for
              loans you have arranged yourselves.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/demo/investor" className="inline-flex h-12 items-center rounded-lg bg-white px-6 font-semibold text-ink-900 transition-colors hover:bg-ink-100">
                See the investor dashboard
              </Link>
              <Link href="/demo/operator" className="inline-flex h-12 items-center rounded-lg px-6 font-semibold ring-1 ring-inset ring-white/50 transition-colors hover:bg-white/10">
                See the operator dashboard
              </Link>
            </div>
          </div>
          <div id="pilot" className="rounded-xl bg-white p-6 text-ink-900 sm:p-7">
            <h3 className="font-display text-xl">The founding pilot</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              Loan records and two-key milestones work today. {FOUNDING_PLACES} founding operator places at £40 a month.
            </p>
            <div className="mt-3 border-t border-line pt-3">
              <DiscoveryWaitlistForm />
            </div>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}

function SectionHead({ id, title, sub, link }: { id: string; title: string; sub?: string; link?: { href: string; label: string } }) {
  return (
    <div className="mb-7 flex flex-wrap sm:mb-10 items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h2 id={id} className="font-display text-[2rem] leading-[1.08] text-ink-900 sm:text-[2.6rem]">
          {title}
        </h2>
        {sub && <p className="mt-3 text-lg leading-relaxed text-ink-600">{sub}</p>}
      </div>
      {link && (
        <Link href={link.href} className={buttonClass("secondary", "sm")}>
          {link.label} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm font-medium text-ink-900">{label}</dt>
      <dd className="num font-display order-first mb-2 text-[2.2rem] leading-none text-ink-900 sm:text-[2.75rem]">{value}</dd>
      <dd className="mt-1 text-sm text-ink-600">{note}</dd>
    </div>
  );
}

/** One table on large screens; the same rows stack on phones. */
function OperatorTable() {
  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-card)]">
      <table className="w-full text-sm">
        <caption className="sr-only">Fictional operators and their repayment records</caption>
        <thead className="max-md:sr-only">
          <tr className="border-b border-line text-left text-xs text-ink-600">
            {["Operator", "Completed", "Repaid on time", "Late", "Defaults", "Open disputes", "Checks", "Reviews"].map((h, i) => (
              <th key={h} scope="col" className={cx("px-4 py-3 font-medium", i === 0 && "pl-6", i === 7 && "pr-6")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FEATURED_OPERATORS.map((slug) => {
            const o = operatorBySlug(slug)!;
            const level = verificationLevel(o);
            const cell = "num align-middle md:table-cell md:px-4 md:py-4 max-md:flex max-md:flex-col";
            const name = (t: string) => (
              <span className="text-xs font-normal text-ink-600 md:hidden" aria-hidden="true">
                {t}
              </span>
            );
            return (
              <tr key={slug} className={cx("relative border-b border-line/70 transition-colors last:border-b-0 hover:bg-paper max-md:grid-cols-3 max-md:gap-x-3 max-md:gap-y-3 max-md:p-5", PHONE_OPERATORS.includes(slug) ? "max-md:grid" : "max-md:hidden")}>
                <th scope="row" className="py-4 pl-6 pr-4 text-left font-normal max-md:col-span-3 max-md:p-0">
                  <span className="flex items-center gap-3">
                    <Avatar operator={o} size={38} />
                    <span className="min-w-0">
                      <Link href={`/marketplace/operators/${slug}`} className="font-semibold text-ink-900 after:absolute after:inset-0">
                        {o.company}
                      </Link>
                      <span className="block text-ink-600">
                        {o.base.town}, {o.yearsExperience} years
                      </span>
                    </span>
                  </span>
                </th>
                <td className={cell}>
                  {name("Completed")}
                  {o.completed}
                </td>
                <td className={cell}>
                  {name("Repaid on time")}
                  {o.loansDue === 0 ? "None due" : `${o.repaidOnTime} of ${o.loansDue}`}
                </td>
                <td className={cx(cell, o.lateRepayments > 0 && "font-semibold text-amber-700")}>
                  {name("Late")}
                  {o.lateRepayments}
                </td>
                <td className={cx(cell, o.defaults > 0 && "font-semibold text-rust-700")}>
                  {name("Defaults")}
                  {o.defaults}
                </td>
                <td className={cx(cell, o.disputes.open > 0 && "font-semibold text-rust-700")}>
                  {name("Open disputes")}
                  {o.disputes.open}
                </td>
                <td className={cx(cell, "md:whitespace-nowrap")}>
                  {name("Checks")}
                  {level}
                </td>
                <td className={cx(cell, "whitespace-nowrap md:pr-6")}>
                  {name("Reviews")}
                  <Stars value={averageRating(o)} count={o.reviews.length} size={12} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Pathway({ photo, who, title, points, href, cta }: { photo: string; who: string; title: string; points: string[]; href: string; cta: string }) {
  return (
    <article className="lift group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white">
      <div className="aspect-[16/8] overflow-hidden bg-paper-2 max-md:hidden">
        <Photo stem={photo} size="lg" sizes="(min-width: 768px) 50vw, 100vw" alt="" />
      </div>
      <div className="flex flex-1 flex-col p-6 sm:p-8">
        <p className="text-sm text-ink-600">{who}</p>
        <h3 className="font-display mt-1.5 text-[1.6rem] leading-[1.12] text-ink-900">{title}</h3>
        <ul className="mt-5 flex-1 space-y-2.5 text-ink-700">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5">
              <Check size={18} className="mt-0.5 shrink-0 text-ink-500" aria-hidden="true" />
              {p}
            </li>
          ))}
        </ul>
        <Link href={href} className="mt-7 inline-flex items-center gap-1.5 self-start font-semibold text-ink-900 after:absolute after:inset-0">
          {cta} <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}

function CheckList({ title, items, note, wide, planned }: { title: string; items: string[]; note?: string; wide?: boolean; planned?: boolean }) {
  return (
    <div className="border-t border-ink-900 pt-5">
      <h4 className="font-semibold text-ink-900">{title}</h4>
      <ul className={cx("mt-4 grid gap-x-4 gap-y-2 text-sm text-ink-700", !wide && "grid-cols-2")}>
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            {planned ? (
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full border border-dashed border-ink-400" aria-hidden="true" />
            ) : (
              <Check size={15} className="mt-0.5 shrink-0 text-ink-500" aria-hidden="true" />
            )}
            {i}
          </li>
        ))}
      </ul>
      {note && <p className="mt-4 text-sm leading-relaxed text-ink-600">{note}</p>}
    </div>
  );
}

/** One grey key: only one side has spoken. */
function SelfKey() {
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-ink-400 text-white">
        <Check size={20} strokeWidth={2.5} />
      </span>
      <span className="-mx-0.5 h-1.5 w-12 bg-ink-100" />
      <span className="h-11 w-11 rounded-full border-2 border-dashed border-ink-300 bg-white" />
    </span>
  );
}
