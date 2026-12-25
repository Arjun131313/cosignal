import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, BadgeCheck, CheckCircle2, ChevronLeft, Clock, MapPin, MessageSquareQuote, ShieldCheck } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton, buttonClass, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import {
  FERNHOLLOW_LOANS,
  OPERATORS,
  averageRating,
  compactPounds,
  developmentsFor,
  disclosureScore,
  onTimeRate,
  operatorBySlug,
  percent,
  sumEvidence,
  verificationLevel,
  type CheckState,
  type Evidence,
  type Operator,
} from "@/lib/marketplace";
import { Avatar, CompanyMark, DemoLabel, EVIDENCE, EvidenceLegend, Photo, Portrait, RepaymentStrip, Stars, Tag } from "@/components/market/primitives";
import { DevelopmentCard } from "@/components/market/cards";
import { exceptionsFor } from "@/components/market/operator-facts";
import { CompareButton, CompareTray, DemoActionButton, SaveButton } from "@/components/market/actions";
import { ActionBar } from "@/components/market/phone-bar";
import { PhoneFold } from "@/components/market/phone-fold";
import { SectionNav } from "@/components/market/section-nav";
import { LoanBreakdown } from "@/components/market/loan-breakdown";
import { ShareButton } from "@/components/market/share-button";
import { MIN_SCORED, pointAverages } from "@/lib/review-points";
import { ReviewChallenge } from "@/components/market/review-challenge";
import { TrackView } from "@/components/market/track-view";
import { RaisedRepaidChart } from "@/components/market/charts";

export function generateStaticParams() {
  return OPERATORS.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: PageProps<"/marketplace/operators/[slug]">): Promise<Metadata> {
  const o = operatorBySlug((await params).slug);
  return { title: o ? `${o.company} (fictional)` : "Operator" };
}

export default function OperatorPage({ params }: PageProps<"/marketplace/operators/[slug]">) {
  return (
    <PublicPage phoneBar={null}>
      <Suspense fallback={<PageSkeleton label="Loading the profile" />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}

const SECTIONS = [
  ["track-record", "Track record"],
  ["developments", "Developments"],
  ["overview", "About"],
  ["reviews", "Reviews"],
  ["checks", "Checks"],
  ["company", "Company"],
] as const;

async function Content({ params }: { params: PageProps<"/marketplace/operators/[slug]">["params"] }) {
  const { slug } = await params;
  const o = operatorBySlug(slug);
  if (!o) notFound();
  const devs = developmentsFor(o.slug);

  return (
    <>
      <TrackView kind="operators" slug={o.slug} />
      <div className="wrap pb-16 lg:pt-5">
        <Link href="/marketplace" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900 max-lg:hidden">
          <ChevronLeft size={16} aria-hidden="true" /> All operators
        </Link>
        <Cover o={o} />
        <div className="grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0">
            <Identity o={o} />
            <KeyFigures o={o} />
            <Exceptions o={o} />
            <SectionNav sections={SECTIONS} className="mt-8 max-lg:-mx-5 max-lg:sm:-mx-8" />
            <div className="space-y-14 pt-9 lg:space-y-16">
              <TrackRecord o={o} />
              <section id="developments" aria-labelledby="h-devs" className="scroll-mt-32">
                <H2 id="h-devs" sub={`${o.current} live, ${o.completed} completed in total. Listed here: ${devs.length}.`}>
                  Developments
                </H2>
                <ul className="grid gap-5 sm:grid-cols-2">
                  {devs.map((d) => (
                    <li key={d.slug}>
                      <DevelopmentCard d={d} />
                    </li>
                  ))}
                </ul>
              </section>
              <Overview o={o} />
              <Reviews o={o} />
              <Checks o={o} />
              <Company o={o} />
            </div>
          </div>
          <Meet o={o} />
        </div>
      </div>
      <CompareTray />
      <ActionBar>
        <SaveButton kind="operators" slug={o.slug} name={o.company} variant="bar" />
        <CompareButton slug={o.slug} name={o.company} variant="bar" />
        <Introduce o={o} className="ml-1 flex-1 max-[359px]:px-1.5 max-[359px]:text-[0.8125rem]" />
      </ActionBar>
    </>
  );
}

/** Asking to meet. Always the demonstration dialog: nothing is sent. */
function Introduce({ o, className }: { o: Operator; className?: string }) {
  const open = developmentsFor(o.slug).find((d) => d.status === "Seeking capital");
  return (
    <DemoActionButton
      what="Requesting an introduction"
      simulate={open && { href: `/demo/introductions?start=${open.slug}`, label: "Try it in the simulation" }}
      className={buttonClass("primary", "lg", cx("max-sm:px-3", className))}
    >
      Request an introduction
    </DemoActionButton>
  );
}

/** Their buildings, edge to edge. A phone swipes through them; a larger screen sees up to three at once. */
function Cover({ o }: { o: Operator }) {
  const shots = developmentsFor(o.slug)
    .flatMap((d) => Array.from(new Set(d.photos)).map((stem, i) => ({ stem, d, i })))
    .filter((s, n, all) => all.findIndex((x) => x.stem === s.stem) === n)
    // The front of every building comes before the second photo of any of them.
    .sort((a, b) => a.i - b.i)
    .slice(0, 5);
  const three = shots.length >= 3;
  return (
    <div role="group" aria-label={`Photos of developments by ${o.company}`} className="max-lg:-mx-5 max-lg:sm:-mx-8 lg:mt-4">
      <ul tabIndex={0} aria-label="Photos" className={cx("no-scrollbar flex h-56 snap-x snap-mandatory overflow-x-auto bg-paper-2 sm:h-80 lg:grid lg:h-[23rem] lg:gap-2 lg:overflow-hidden lg:rounded-2xl", three && "lg:grid-cols-[2fr_1fr] lg:grid-rows-2")}>
        {shots.map(({ stem, d }, n) => (
          <li key={stem} className={cx("relative h-full w-full shrink-0 snap-center overflow-hidden lg:h-auto lg:min-h-0", n === 0 && three && "lg:row-span-2", n > (three ? 2 : 0) && "lg:hidden")}>
            <Photo stem={stem} alt={`${d.title}, ${d.place.town}`} size="lg" priority={n === 0} sizes="(min-width: 1024px) 55rem, 100vw" className="absolute inset-0" />
            <span className="absolute right-3 top-3 max-w-[70%] lg:bottom-3 lg:top-auto rounded-md bg-night/75 px-2 py-0.5 text-right text-xs text-white [text-wrap:balance]">
              {d.title}
              {shots.length > 1 && (
                <span className="num lg:hidden">
                  , {n + 1} of {shots.length}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Identity({ o }: { o: Operator }) {
  const level = verificationLevel(o);
  const lastChecked = o.checks.map((c) => c.checkedOn ?? "").sort().at(-1);
  return (
    <header>
      <div className="flex items-end justify-between gap-4">
        <Portrait slug={o.slug} name={o.lead.name} priority className="relative -mt-14 size-28 rounded-2xl ring-4 ring-white sm:-mt-20 sm:size-40" />
        <span className="pb-1 lg:hidden">
          <ShareButton path={`/marketplace/operators/${o.slug}`} title={o.company} />
        </span>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <CompanyMark operator={o} size={44} className="max-sm:hidden" />
        <h1 className="font-display text-[1.9rem] leading-[1.1] text-ink-900 sm:text-[2.6rem]">{o.company}</h1>
      </div>
      <p className="mt-2 text-lg text-ink-700">
        Led by {o.lead.name}, {o.lead.role.toLowerCase()}
      </p>
      <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-ink-700">
        <li className="flex items-center gap-1.5">
          <MapPin size={16} aria-hidden="true" className="text-ink-500" /> {o.base.town}, {o.base.region}
        </li>
        <li>
          <a href="#checks" className={cx("flex items-center gap-1.5 font-medium underline-offset-4 hover:underline", level === "All checks passed" ? "text-sky-700" : "text-amber-700")}>
            <ShieldCheck size={16} aria-hidden="true" /> {level}
          </a>
          <span className="block text-sm text-ink-600">Simulated{lastChecked && `, latest ${formatDate(lastChecked)}`}</span>
        </li>
        <li>
          <Stars value={averageRating(o)} count={o.reviews.length} />
        </li>
        <li>
          <DemoLabel />
        </li>
      </ul>
      <p className="mt-5 max-w-[42rem] text-xl leading-snug text-ink-900">{o.headline}</p>
      <ul aria-label="Specialisms" className="mt-4 flex flex-wrap gap-2">
        {o.strategies.map((s) => (
          <li key={s} className="rounded-lg bg-paper-2 px-3 py-1 text-[0.9375rem] text-ink-800">
            {s}
          </li>
        ))}
      </ul>
    </header>
  );
}

function KeyFigures({ o }: { o: Operator }) {
  return (
    <section aria-label="Key figures" className="mt-7">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-5 border-t border-line pt-6 md:grid-cols-[auto_auto_1fr_auto] md:gap-x-10">
        <Key label="Years in property" value={o.yearsExperience} evidence="self" />
        <Key label="Projects completed" value={o.completed} evidence="self" />
        <Key label="Loans repaid on time" value={o.loansDue ? `${o.repaidOnTime} of ${o.loansDue}` : "None due"} evidence={o.loansDue ? "both" : undefined} className="max-md:order-first max-md:col-span-3">
          <RepaymentStrip o={o} size="lg" />
        </Key>
        <Key label="Investors who came back" value={`${o.repeatInvestors} of ${o.totalInvestors}`} evidence="self" />
      </dl>
    </section>
  );
}

function Key({ label, value, evidence, className, children }: { label: string; value: React.ReactNode; evidence?: Evidence; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cx("flex flex-col", className)}>
      <dt className="text-ink-600 max-md:text-sm">{label}</dt>
      <dd className="num mt-0.5 font-display text-[1.6rem] leading-tight text-ink-900 sm:text-[2.25rem]">{value}</dd>
      {children && <dd className="my-2.5">{children}</dd>}
      {evidence && (
        <dd className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-600">
          <span className={cx("size-2 shrink-0 rounded-full", EVIDENCE[evidence].dot)} aria-hidden="true" />
          {EVIDENCE[evidence].label}
        </dd>
      )}
    </div>
  );
}

/** Directly under the figures, on every profile, at every size. */
function Exceptions({ o }: { o: Operator }) {
  const list = exceptionsFor(o);
  if (list.length === 0) {
    return (
      <p data-testid="exceptions" className="mt-6 rounded-xl bg-paper px-4 py-3 text-ink-700">
        {o.loansDue ? "No late repayments, defaults or open disputes on the loans recorded here. They may have borrowed elsewhere, so ask." : "No loan has reached its due date, so there is no repayment history to judge yet."}
      </p>
    );
  }
  return (
    <section data-testid="exceptions" aria-labelledby="h-exceptions" className="mt-6 rounded-xl border border-amber-600/30 bg-amber-50 p-4 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="h-exceptions" className="font-semibold text-ink-900">
          Ask about these before you go further
        </h2>
        <a href="#track-record" className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
          See the record
        </a>
      </div>
      <ul className="mt-2.5 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
        {list.map((x) => (
          <li key={x.text} className="flex gap-2.5">
            <AlertTriangle size={18} aria-hidden="true" className={cx("mt-0.5 shrink-0", x.tone === "bad" ? "text-rust-700" : "text-amber-700")} />
            <span>
              <span className={cx("block font-semibold", x.tone === "bad" ? "text-rust-700" : "text-amber-700")}>{x.text}</span>
              <span className="text-sm text-ink-700">{x.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Stays beside the page on a large screen. A phone has the bar at the bottom instead. */
function Meet({ o }: { o: Operator }) {
  return (
    <aside aria-label={`Meet ${o.lead.name}`} className="mt-8 self-start max-lg:hidden lg:sticky lg:top-24">
      <div className="rounded-2xl border border-line bg-white p-6 shadow-[var(--shadow-lift)]">
        <p className="font-display text-xl text-ink-900">Meet {o.lead.name}</p>
        <p className="mt-1.5 text-ink-600">{o.lead.name.split(" ")[0]} would see which checks you have passed, never your documents or balances.</p>
        <Introduce o={o} className="mt-5 w-full" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <SaveButton kind="operators" slug={o.slug} name={o.company} variant="full" />
          <CompareButton slug={o.slug} name={o.company} variant="full" />
          <ShareButton path={`/marketplace/operators/${o.slug}`} title={o.company} className="col-span-2 w-full" />
        </div>
        <p className="mt-4 text-sm text-ink-600">This operator is fictional, so nothing is sent. Lending puts your capital at risk.</p>
      </div>
      <p className="mt-4 px-1 text-sm text-ink-600">
        Member since {formatDate(o.memberSince)}, {o.plan} plan. Profile data last refreshed 1 December 2026.
      </p>
    </aside>
  );
}

function H2({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h2 id={id} className="font-display text-[1.75rem] leading-tight text-ink-900">
        {children}
      </h2>
      {sub && <p className="mt-1 max-w-[70ch] text-sm text-ink-600">{sub}</p>}
    </div>
  );
}

function Overview({ o }: { o: Operator }) {
  return (
    <section id="overview" aria-labelledby="h-overview" className="scroll-mt-32">
      <H2 id="h-overview">About {o.lead.name.split(" ")[0]} and the team</H2>
      <p className="max-w-[65ch] text-lg leading-relaxed text-ink-800">{o.bio}</p>
      <p className="mt-3 max-w-[65ch] leading-relaxed text-ink-700">{o.background}</p>
      <dl className="mt-6 grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-500">Property types</dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {o.propertyTypes.map((s) => (
              <Tag key={s}>{s}</Tag>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Areas</dt>
          <dd className="mt-1.5 text-sm text-ink-800">{o.areas.join(", ")}</dd>
        </div>
      </dl>
      <h3 className="mt-8 text-lg font-semibold text-ink-900">Team</h3>
      <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {[o.lead, ...o.team].map((p, i) => (
          <li key={p.name} className="flex items-center gap-3 border-t border-line py-3">
            {i === 0 ? (
              <Avatar operator={o} size={56} />
            ) : p.name === "Aisha Rahman" ? (
              <Portrait slug="aisha-rahman" className="size-14 shrink-0 rounded-full" />
            ) : (
              <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-paper-2 text-sm font-semibold text-ink-700">
                {p.name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")}
              </span>
            )}
            <div>
              <p className="font-medium text-ink-900">{p.name}</p>
              <p className="text-sm text-ink-600">
                {p.role}
                {p.years ? `, ${p.years} years` : ""}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EvidenceBar({ r, label }: { r: Record<Evidence, number>; label: string }) {
  const total = sumEvidence(r);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-ink-600">{label}</p>
        <p className="num font-display text-2xl text-ink-900">{compactPounds(total)}</p>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
        {(["verified", "both", "self"] as Evidence[]).map((k) => (
          <div key={k} className={EVIDENCE[k].dot} style={{ width: `${(r[k] / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-xs">
        {(["verified", "both", "self"] as Evidence[]).map((k) => (
          <li key={k}>
            <span className="num block font-semibold text-ink-900">{compactPounds(r[k])}</span>
            <span className="text-ink-500">{EVIDENCE[k].short}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrackRecord({ o }: { o: Operator }) {
  const rate = onTimeRate(o);
  const ds = disclosureScore(o);
  return (
    <section id="track-record" aria-labelledby="h-track" className="scroll-mt-32">
      <H2 id="h-track" sub="Repayments, defaults and disputes count only loans both sides confirmed. Amounts are split by how we know them.">
        Track record
      </H2>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-4">
        <Stat label="Repaid on time" value={rate === null ? "None due yet" : `${o.repaidOnTime} of ${o.loansDue}`} note={rate === null ? undefined : percent(rate)} tone={rate !== null && rate >= 0.95 ? "good" : undefined} />
        <Stat label="Late repayments" value={String(o.lateRepayments)} tone={o.lateRepayments ? "warn" : undefined} />
        <Stat label="Defaults" value={String(o.defaults)} tone={o.defaults ? "bad" : undefined} />
        <Stat label="Disputes" value={`${o.disputes.open} open`} note={`${o.disputes.resolved} resolved`} tone={o.disputes.open ? "bad" : undefined} />
        <Stat label="Outstanding now" value={compactPounds(o.outstanding)} note="self-reported" />
        <Stat label="Repeat investors" value={`${o.repeatInvestors} of ${o.totalInvestors}`} note="self-reported" />
        <Stat label="Completed" value={String(o.completed)} note="developments, self-reported" />
        <Stat label="Live now" value={String(o.current)} note="developments, self-reported" />
      </dl>
      <p className="mt-2 text-xs text-ink-500">Repayment counts include only loans both parties confirmed on the platform. Delays, defaults and disputes can never be deleted or hidden by the operator.</p>

      {o.slug === "fernhollow" ? (
        <LoanBreakdown loans={FERNHOLLOW_LOANS} />
      ) : (
        <p className="mt-6 text-sm text-ink-700">
          Loan by loan detail is filled in for one example operator,{" "}
          <Link href="/marketplace/operators/fernhollow#loans" className="font-medium text-ink-900 underline underline-offset-2">
            Fernhollow Homes
          </Link>
          .
        </p>
      )}

      <PhoneFold label="Show amounts borrowed and repaid" className="mt-8">
      <h3 className="mb-3 text-lg font-semibold text-ink-900 max-md:hidden">Amounts borrowed and repaid</h3>
      <EvidenceLegend className="mb-4" />
      <div className="grid gap-5 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:grid-cols-2 sm:p-6">
        <EvidenceBar r={o.raised} label="Capital borrowed" />
        <EvidenceBar r={o.repaid} label="Capital repaid" />
      </div>
      <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold text-ink-900">Borrowed and repaid each year</h3>
          <ul className="flex gap-4 text-xs text-ink-600" aria-hidden="true">
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-ink-300" /> Borrowed
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-ink-800" /> Repaid
            </li>
          </ul>
        </div>
        <div className="mt-4">
          <RaisedRepaidChart data={o.history} />
        </div>
        <table className="sr-only">
          <caption>Capital borrowed and repaid by year</caption>
          <thead>
            <tr>
              <th>Year</th>
              <th>Borrowed</th>
              <th>Repaid</th>
            </tr>
          </thead>
          <tbody>
            {o.history.map((h) => (
              <tr key={h.year}>
                <td>{h.year}</td>
                <td>£{h.raised.toLocaleString("en-GB")}</td>
                <td>£{h.repaid.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </PhoneFold>

      <div className={cx("mt-6 flex gap-4 rounded-[var(--radius-card)] border p-5", ds !== null && ds < 1 ? "border-amber-600/30 bg-amber-50" : "border-sky-700/20 bg-sky-50")}>
        <span className={cx("mt-0.5 shrink-0", ds !== null && ds < 1 ? "text-amber-700" : "text-sky-700")} aria-hidden="true">
          {ds !== null && ds < 1 ? <AlertTriangle size={20} /> : <BadgeCheck size={20} />}
        </span>
        <div>
          <h3 className="font-semibold text-ink-900">
            Disclosure check: {o.chargesRecorded} of {o.chargesRegistered} registered charges are shown here
          </h3>
          <p className="mt-1 text-sm text-ink-700">
            We compare the secured loans registered against the company at Companies House with the loans the operator has recorded on {""}
            this platform. A gap means some borrowing is not shown on this profile, so the track record may be incomplete.
          </p>
          <p className="mt-1 text-xs text-ink-500">Unsecured loans do not appear on the charges register, so this check cannot catch them.</p>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="bg-white p-4">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className={cx("num mt-1 text-xl font-semibold", tone === "good" ? "text-signal-700" : tone === "warn" ? "text-amber-700" : tone === "bad" ? "text-rust-700" : "text-ink-900")}>{value}</dd>
      {note && <dd className="text-xs text-ink-500">{note}</dd>}
    </div>
  );
}

function Reviews({ o }: { o: Operator }) {
  const rating = averageRating(o);
  const points = pointAverages(o.reviews);
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: o.reviews.filter((r) => r.rating === s).length }));
  return (
    <section id="reviews" aria-labelledby="h-reviews" className="scroll-mt-32">
      <H2 id="h-reviews" sub="Demonstration reviews. Only the other side of a loan both parties confirmed can leave a review. Operators can reply but cannot remove a review.">
        Reviews
      </H2>
      {o.reviews.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-6 text-sm text-ink-600">No reviews yet. Reviews open once a confirmed loan reaches repayment.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[15rem_1fr]">
          <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
            <p className="num font-display text-4xl text-ink-900">{rating?.toFixed(1)}</p>
            <Stars value={rating} />
            <p className="mt-1 text-xs text-ink-500">{o.reviews.length} reviews</p>
            <ul className="mt-4 space-y-1.5" aria-label="Ratings breakdown">
              {dist.map(({ s, n }) => (
                <li key={s} className="flex items-center gap-2 text-xs text-ink-600">
                  <span className="w-3">{s}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                    <span className="block h-full rounded-full bg-amber-500" style={{ width: `${(n / o.reviews.length) * 100}%` }} />
                  </span>
                  <span className="w-3 text-right">{n}</span>
                </li>
              ))}
            </ul>
            {points ? (
              <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-xs" aria-label="Average for each point">
                {points.map((p) => (
                  <div key={p.label} className="flex justify-between gap-3">
                    <dt className="text-ink-600">{p.label}</dt>
                    <dd className="num whitespace-nowrap text-right text-ink-900">
                      {p.average.toFixed(1)} <span className="text-ink-600">(lowest {p.lowest})</span>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-5 border-t border-line pt-4 text-xs text-ink-600">Averages for each point appear once there are {MIN_SCORED} reviews.</p>
            )}
          </div>
          <ul className="space-y-4">
            {o.reviews.map((r) => (
              <li key={r.id} className="border-t border-line pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars value={r.rating} size={13} />
                  <span className="text-xs text-ink-500">{formatDate(r.date)}</span>
                </div>
                <p className="mt-2 max-w-[65ch] leading-relaxed text-ink-800">&ldquo;{r.text}&rdquo;</p>
                <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                  <span>{r.author}</span>
                  <span>Loan confirmed by both sides</span>
                </p>
                <ReviewChallenge id={r.id} />
                {r.reply && (
                  <div className="mt-3 border-l-2 border-line pl-3 text-sm text-ink-700">
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                      <MessageSquareQuote size={13} aria-hidden="true" /> Reply from {o.lead.name}
                    </p>
                    {r.reply}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const STATE: Record<CheckState, { label: string; cls: string; icon: React.ReactNode }> = {
  passed: { label: "Passed", cls: "text-sky-700", icon: <CheckCircle2 size={15} aria-hidden="true" /> },
  attention: { label: "Needs attention", cls: "text-amber-700", icon: <AlertTriangle size={15} aria-hidden="true" /> },
  pending: { label: "In review", cls: "text-ink-600", icon: <Clock size={15} aria-hidden="true" /> },
  "not-started": { label: "Not started", cls: "text-ink-500", icon: <Clock size={15} aria-hidden="true" /> },
};

function Checks({ o }: { o: Operator }) {
  // Anything not passed comes first and is never folded away.
  const open = o.checks.filter((c) => c.state !== "passed");
  const passed = o.checks.filter((c) => c.state === "passed");
  return (
    <section id="checks" aria-labelledby="h-checks" className="scroll-mt-32">
      <H2 id="h-checks" sub="Every check says what was looked at, when, from where, and what it does not tell you. No check is a credit check, a guarantee or an audit.">
        Checks
      </H2>
      {open.length > 0 && <CheckRows checks={open} />}
      {passed.length > 0 && (
        <PhoneFold label={`Show the ${passed.length} checks that passed`} className={open.length > 0 ? "-mt-px max-md:mt-4" : undefined}>
          <CheckRows checks={passed} />
        </PhoneFold>
      )}
    </section>
  );
}

function CheckRows({ checks }: { checks: Operator["checks"] }) {
  return (
    <ul className="border-b border-line">
      {checks.map((c) => {
        const s = STATE[c.state];
        return (
          <li key={c.key} className="grid gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[12rem_minmax(0,1fr)]" data-testid="scoped-badge">
            <div>
              <p className="font-medium text-ink-900">{c.label}</p>
              <p className={cx("mt-0.5 inline-flex items-center gap-1 text-sm font-medium", s.cls)}>
                {s.icon}
                {s.label}
              </p>
            </div>
            <div className="max-w-[65ch]">
              <p className="text-sm text-ink-700">{c.detail}</p>
              <p className="mt-1 text-xs text-ink-500">
                {c.checkedOn ? `Checked ${formatDate(c.checkedOn)}. ` : ""}Limits: {c.limit}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Company({ o }: { o: Operator }) {
  return (
    <section id="company" aria-labelledby="h-company" className="scroll-mt-32">
      <H2 id="h-company" sub="From Companies House. Fictional company numbers start ZZ, a prefix Companies House does not issue.">
        Company and director history
      </H2>
      <dl className="grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-500">Company number</dt>
          <dd className="num font-semibold">{o.companyNumber}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Incorporated</dt>
          <dd className="font-semibold">{formatDate(o.incorporated)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Registered charges</dt>
          <dd className="num font-semibold">{o.chargesRegistered}</dd>
        </div>
      </dl>
      <PhoneFold label="Show director history" className="mt-4">
      <div className="relative overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white" role="region" aria-label="Director history table" tabIndex={0}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Directorships held by the lead director</caption>
          <thead className="bg-paper text-xs text-ink-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">Company</th>
              <th className="px-4 py-2.5 font-medium">Role</th>
              <th className="px-4 py-2.5 font-medium">From</th>
              <th className="px-4 py-2.5 font-medium">To</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {o.directorHistory.map((d) => (
              <tr key={d.number + d.from} className="border-t border-line">
                <td className="px-4 py-2.5">
                  {d.company} <span className="num text-xs text-ink-500">{d.number}</span>
                </td>
                <td className="px-4 py-2.5">{d.role}</td>
                <td className="px-4 py-2.5">{formatDate(d.from)}</td>
                <td className="px-4 py-2.5">{d.to ? formatDate(d.to) : "Present"}</td>
                <td className="px-4 py-2.5">{d.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </PhoneFold>
    </section>
  );
}
