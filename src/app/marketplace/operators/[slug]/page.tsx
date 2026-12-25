import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, BadgeCheck, CalendarDays, CheckCircle2, ChevronLeft, Clock, Lock, MessageSquareQuote, Users } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton, cx } from "@/components/ui";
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
import { Avatar, EVIDENCE, EvidenceBadge, EvidenceLegend, Stars, Tag } from "@/components/market/primitives";
import { DevelopmentCard, OperatorFlags } from "@/components/market/cards";
import { CompareButton, CompareTray, DemoActionButton, SaveButton } from "@/components/market/actions";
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
    <PublicPage>
      <Suspense fallback={<PageSkeleton label="Loading the profile" />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}

const SECTIONS = [
  ["overview", "Overview"],
  ["track-record", "Track record"],
  ["developments", "Developments"],
  ["reviews", "Reviews"],
  ["checks", "Checks"],
  ["company", "Company"],
] as const;

async function Content({ params }: { params: PageProps<"/marketplace/operators/[slug]">["params"] }) {
  const { slug } = await params;
  const o = operatorBySlug(slug);
  if (!o) notFound();
  const devs = developmentsFor(o.slug);
  const rating = averageRating(o);
  const level = verificationLevel(o);
  const lastChecked = o.checks.map((c) => c.checkedOn ?? "").sort().at(-1);

  return (
    <>
      <TrackView kind="operators" slug={o.slug} />
      {/* Header */}
      <section className="border-b border-line bg-white">
        <div className="wrap pb-8 pt-5">
          <Link href="/marketplace?tab=operators" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900">
            <ChevronLeft size={16} aria-hidden="true" /> All operators
          </Link>
          <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div className="flex items-start gap-5">
              <Avatar operator={o} size={72} />
              <div className="min-w-0">
                <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">{o.company}</h1>
                <p className="mt-1 text-ink-700">
                  {o.lead.name}, {o.lead.role.toLowerCase()}. Based in {o.base.town}, {o.base.region}.
                </p>
                <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                  <div>
                    <dt className="text-ink-500">Checks</dt>
                    <dd className="font-medium text-ink-900">{level}</dd>
                    {lastChecked && <dd className="text-ink-600">Latest {formatDate(lastChecked)}</dd>}
                  </div>
                  <div>
                    <dt className="text-ink-500">Reviews</dt>
                    <dd>
                      <Stars value={rating} count={o.reviews.length} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Member</dt>
                    <dd className="text-ink-900">
                      {o.plan}, since {formatDate(o.memberSince)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Status</dt>
                    <dd className="text-ink-900">Fictional example</dd>
                  </div>
                </dl>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <DemoActionButton
                what="Requesting an introduction"
                simulate={devs.find((d) => d.status === "Seeking capital") ? { href: `/demo/introductions?start=${devs.find((d) => d.status === "Seeking capital")!.slug}`, label: "Try it in the simulation" } : undefined}
                className="h-10 rounded-md bg-night px-5 text-sm font-semibold text-white hover:bg-ink-800">
                Request an introduction
              </DemoActionButton>
              <SaveButton kind="operators" slug={o.slug} name={o.company} variant="full" />
              <CompareButton slug={o.slug} name={o.company} variant="full" />
              <ShareButton path={`/marketplace/operators/${o.slug}`} />
            </div>
          </div>
        </div>
      </section>

      {/* Section nav */}
      <nav aria-label="On this page" className="sticky top-16 z-20 border-b border-line bg-white/95 backdrop-blur">
        <ul className="no-scrollbar wrap flex gap-6 overflow-x-auto text-sm">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block whitespace-nowrap border-b-2 border-transparent py-3 text-ink-700 hover:border-ink-400 hover:text-ink-900">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="wrap grid gap-10 py-10 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-14">
          <Overview o={o} />
          <TrackRecord o={o} />
          <section id="developments" aria-labelledby="h-devs" className="scroll-mt-12">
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
          <Reviews o={o} />
          <Checks o={o} />
          <Company o={o} />
        </div>
        <Sidebar o={o} />
      </div>
      <CompareTray names={Object.fromEntries(OPERATORS.map((x) => [x.slug, x.company]))} />
    </>
  );
}

function H2({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h2 id={id} className="font-display text-[1.6rem] leading-tight text-ink-900">
        {children}
      </h2>
      {sub && <p className="mt-1 max-w-[70ch] text-sm text-ink-600">{sub}</p>}
    </div>
  );
}

function Overview({ o }: { o: Operator }) {
  return (
    <section id="overview" aria-labelledby="h-overview" className="scroll-mt-12">
      <H2 id="h-overview">Overview</H2>
      <p className="max-w-[65ch] text-lg leading-relaxed text-ink-800">{o.headline}</p>
      <p className="mt-4 max-w-[70ch] leading-relaxed text-ink-700">{o.bio}</p>
      <p className="mt-3 max-w-[70ch] leading-relaxed text-ink-700">{o.background}</p>
      <dl className="mt-6 grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-500">Strategies</dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {o.strategies.map((s) => (
              <Tag key={s}>{s}</Tag>
            ))}
          </dd>
        </div>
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
        <div>
          <dt className="text-xs text-ink-500">Experience</dt>
          <dd className="mt-1.5 text-sm text-ink-800">
            {o.yearsExperience} years <EvidenceBadge evidence="self" compact />
          </dd>
        </div>
      </dl>
      <h3 className="mt-8 font-semibold text-ink-900">Team</h3>
      <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {[o.lead, ...o.team].map((p, i) => (
          <li key={p.name} className="flex items-center gap-3 border-t border-line py-3">
            {i === 0 ? (
              <Avatar operator={o} size={44} />
            ) : (
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper-2 text-sm font-semibold text-ink-700">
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
    <section id="track-record" aria-labelledby="h-track" className="scroll-mt-12">
      <H2 id="h-track" sub="Each figure is split by how we know it. Nothing is blended.">
        Track record
      </H2>
      <EvidenceLegend className="mb-5" />
      <div className="grid gap-5 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:grid-cols-2 sm:p-6">
        <EvidenceBar r={o.raised} label="Capital borrowed" />
        <EvidenceBar r={o.repaid} label="Capital repaid" />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-4">
        <Stat label="Repaid on time" value={rate === null ? "None due yet" : `${o.repaidOnTime} of ${o.loansDue}`} note={rate === null ? undefined : percent(rate)} tone={rate !== null && rate >= 0.95 ? "good" : undefined} />
        <Stat label="Late repayments" value={String(o.lateRepayments)} tone={o.lateRepayments ? "warn" : undefined} />
        <Stat label="Defaults" value={String(o.defaults)} tone={o.defaults ? "bad" : undefined} />
        <Stat label="Disputes" value={`${o.disputes.open} open`} note={`${o.disputes.resolved} resolved`} tone={o.disputes.open ? "bad" : undefined} />
        <Stat label="Outstanding now" value={compactPounds(o.outstanding)} />
        <Stat label="Repeat investors" value={`${o.repeatInvestors} of ${o.totalInvestors}`} />
        <Stat label="Completed" value={String(o.completed)} note="developments" />
        <Stat label="Live now" value={String(o.current)} note="developments" />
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

      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold text-ink-900">Borrowed and repaid each year</h3>
          <ul className="flex gap-4 text-xs text-ink-600" aria-hidden="true">
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-ink-300" /> Borrowed
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-signal-600" /> Repaid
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
    <section id="reviews" aria-labelledby="h-reviews" className="scroll-mt-12">
      <H2 id="h-reviews" sub="These reviews are made up for the demonstration. Only the other side of a loan both parties confirmed can leave a review. Operators can reply but cannot remove a review.">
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
                  <EvidenceBadge evidence="both" compact />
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
  return (
    <section id="checks" aria-labelledby="h-checks" className="scroll-mt-12">
      <H2 id="h-checks" sub="Every check says what was looked at, when, from where, and what it does not tell you. No check is a credit check, a guarantee or an audit.">
        Checks
      </H2>
      <ul className="border-b border-line">
        {o.checks.map((c) => {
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
    </section>
  );
}

function Company({ o }: { o: Operator }) {
  return (
    <section id="company" aria-labelledby="h-company" className="scroll-mt-12">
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
      <div className="relative mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white" role="region" aria-label="Director history table" tabIndex={0}>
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
    </section>
  );
}

function Sidebar({ o }: { o: Operator }) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start" aria-label="Summary">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <p className="text-xs text-ink-500">At a glance</p>
        <dl className="mt-3 space-y-2.5 text-sm">
          <Row k="Repaid, confirmed by both" v={compactPounds(o.repaid.both)} />
          <Row k="Repaid, independently verified" v={compactPounds(o.repaid.verified)} />
          <Row k="Repaid, self-reported" v={compactPounds(o.repaid.self)} />
          <Row k="On time" v={o.loansDue ? `${o.repaidOnTime} of ${o.loansDue}` : "None due yet"} />
          <Row k="Investors" v={`${o.totalInvestors}, ${o.repeatInvestors} came back`} />
        </dl>
        <div className="mt-4">
          <OperatorFlags o={o} />
        </div>
      </div>
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 text-sm text-ink-700">
        <p className="flex items-center gap-2 font-semibold text-ink-900">
          <Lock size={15} aria-hidden="true" /> How this profile stays honest
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Reviews only from the other side of a confirmed loan.</li>
          <li>Registered charges are compared with recorded loans.</li>
          <li>Loans between related people are flagged and left out of totals.</li>
          <li>Delays, defaults and disputes can never be deleted.</li>
          <li>Nobody can pay to change a check or a score.</li>
        </ul>
      </div>
      <div className="rounded-[var(--radius-card)] bg-night p-5 text-sm text-white/80">
        <p className="flex items-center gap-2 font-semibold text-white">
          <Users size={15} aria-hidden="true" /> Investor privacy
        </p>
        <p className="mt-2">Operators never see an investor&rsquo;s documents, balances or proof of funds. They see only that a check passed.</p>
        <p className="mt-3 flex items-center gap-2 text-xs text-white/60">
          <CalendarDays size={13} aria-hidden="true" /> Profile data last refreshed 1 December 2026
        </p>
      </div>
    </aside>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-600">{k}</dt>
      <dd className="num text-right font-semibold text-ink-900">{v}</dd>
    </div>
  );
}
