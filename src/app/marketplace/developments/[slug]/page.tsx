import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, FileText, HardHat, MapPin, TriangleAlert } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton, buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  DEVELOPMENTS,
  averageRating,
  compactPounds,
  developmentBySlug,
  breakEvenFall,
  breakEvenValue,
  fundingLedger,
  downsideTable,
  exitRate,
  SALE_COST_RATE,
  loanToGdv,
  loanToCost,
  operatorBySlug,
  operatorShare,
  percent,
  placeLabel,
  ratioPercent,
  totalCost,
  type Development,
  type Evidence,
  type Operator,
} from "@/lib/marketplace";
import { CompanyMark, DemoLabel, EvidenceBadge, EvidenceLegend, Portrait, RepaymentStrip, Stars, Tag } from "@/components/market/primitives";
import { BeforeAfter, Gallery } from "@/components/market/gallery";
import { CompareButton, CompareTray, DemoActionButton, SaveButton } from "@/components/market/actions";
import { ActionBar } from "@/components/market/phone-bar";
import { SectionNav } from "@/components/market/section-nav";
import { RepaidLine } from "@/components/market/operator-facts";
import { DonutChart, ProgressChart } from "@/components/market/charts";
import { OperatorFlags, statusTone } from "@/components/market/cards";
import { UkMap } from "@/components/market/uk-map";
import { TrackView } from "@/components/market/track-view";
import { SensitivityPanel } from "@/components/market/sensitivity-panel";

export function generateStaticParams() {
  return DEVELOPMENTS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/marketplace/developments/[slug]">): Promise<Metadata> {
  const d = developmentBySlug((await params).slug);
  return { title: d ? `${d.title}, ${d.place.town} (fictional)` : "Development" };
}

export default function DevelopmentPage({ params }: PageProps<"/marketplace/developments/[slug]">) {
  return (
    <PublicPage phoneBar={null}>
      <Suspense fallback={<PageSkeleton label="Loading the development" />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}

const FUND_COLOURS = ["var(--color-ink-800)", "var(--color-teal-500)", "var(--color-ink-300)"];

async function Content({ params }: { params: PageProps<"/marketplace/developments/[slug]">["params"] }) {
  const { slug } = await params;
  const d = developmentBySlug(slug);
  if (!d) notFound();
  const o = operatorBySlug(d.operatorSlug)!;
  const photos = Array.from(new Set(d.photos));

  return (
    <div className="wrap pb-20 pt-6">
      <TrackView kind="developments" slug={d.slug} />
      <Link href="/marketplace?tab=developments" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900">
        <ChevronLeft size={16} aria-hidden="true" /> All developments
      </Link>
      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex flex-wrap items-center gap-1.5">
            <Tag>{d.strategy}</Tag>
            <Tag>{d.propertyType}</Tag>
            <Tag>{d.stage}</Tag>
            <Tag tone={statusTone(d.status)}>{d.status}</Tag>
            <DemoLabel>Demonstration project</DemoLabel>
          </p>
          <h1 className="mt-3 font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.6rem]">{d.title}</h1>
          <p className="mt-1 flex items-center gap-1 text-ink-600">
            <MapPin size={15} aria-hidden="true" /> {placeLabel(d.place, true)}, {d.place.district}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-lg:hidden">
          <SaveButton kind="developments" slug={d.slug} name={d.title} variant="full" />
          <CompareButton kind="developments" slug={d.slug} name={d.title} variant="full" />
        </div>
      </div>

      <div className="mt-6">
        <Gallery photos={photos} title={d.title} />
      </div>

      {/* One column of facts on a phone, in the order people ask: how much, who, then the detail. */}
      <SectionNav sections={SECTIONS.filter(([id]) => id !== "updates" || d.updates.length > 0)} className="-mx-5 mt-8 sm:-mx-8 lg:mx-0" />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <FundingCard d={d} o={o} />
        <div className="min-w-0 space-y-12 lg:order-first">
          <section id="overview" aria-labelledby="h-about" className={ANCHOR}>
            <H2 id="h-about">About this development</H2>
            <p className="max-w-[65ch] text-lg leading-relaxed text-ink-800">{d.summary}</p>
            <p className="mt-3 max-w-[70ch] leading-relaxed text-ink-700">{d.description}</p>
          </section>

          <Figures d={d} />

          <section id="risks" aria-labelledby="h-risks" className={ANCHOR}>
            <H2 id="h-risks" sub="What could go wrong, and what the operator says they have done about it. That reduces a risk; it does not remove it.">
              Risks
            </H2>
            <ul className="divide-y divide-line border-y border-line">
              {d.risks.map((r) => (
                <li key={r.title} className="grid gap-x-6 gap-y-1 py-3.5 text-sm sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <p className="flex gap-2 font-medium text-ink-900">
                    <TriangleAlert size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                    {r.title}
                  </p>
                  <div>
                    <p className="text-ink-800">{r.detail}</p>
                    <p className="mt-1 text-ink-600">Operator&rsquo;s answer: {r.mitigation}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <Scenarios d={d} />
          <Timeline d={d} />
          <Updates d={d} />

          {d.before && d.after && (
            <section aria-labelledby="h-ba">
              <H2 id="h-ba" sub="Drag the handle, or use the arrow keys.">
                Before and after
              </H2>
              <BeforeAfter before={d.before} after={d.after} title={d.title} />
            </section>
          )}

          <section id="documents" aria-labelledby="h-docs" className={ANCHOR}>
            <H2 id="h-docs" sub="What the operator would share after an introduction, and how each one was checked. They cannot be opened here.">
              Documents
            </H2>
            <ul className="divide-y divide-line border-y border-line">
              {d.documents.map((doc) => (
                <li key={doc.name} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 gap-y-1 py-3 sm:grid-cols-[1.25rem_minmax(0,1fr)_auto] sm:items-center">
                  <FileText size={16} className="mt-0.5 text-ink-400" aria-hidden="true" />
                  <span className="text-sm">
                    <span className="font-medium text-ink-900">{doc.name}</span>
                    <span className="block text-xs text-ink-500">
                      {doc.kind}, {doc.pages} pages
                    </span>
                  </span>
                  <span className="max-sm:col-start-2">
                    <EvidenceBadge evidence={doc.evidence} compact />
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section id="location" aria-labelledby="h-where" className={cx(ANCHOR, "grid gap-6 md:grid-cols-2")}>
            <div>
              <H2 id="h-where">Location</H2>
              <UkMap developments={[d]} compact />
            </div>
            <div>
              <H2 id="h-contractor">Contractor</H2>
              <p className="flex items-center gap-2 font-semibold text-ink-900">
                <HardHat size={17} aria-hidden="true" /> {d.contractor.name}
              </p>
              <p className="mt-1 text-sm text-ink-600">{d.contractor.years} years trading</p>
              <p className="mt-2 text-sm text-ink-700">{d.contractor.note}</p>
              <p className="mt-3">
                <EvidenceBadge evidence="self" compact />
              </p>
            </div>
          </section>
        </div>
      </div>
      <CompareTray kind="developments" />
      <ActionBar>
        <SaveButton kind="developments" slug={d.slug} name={d.title} variant="bar" />
        <CompareButton kind="developments" slug={d.slug} name={d.title} variant="bar" />
        {d.status === "Seeking capital" ? (
          <Interest d={d} className="ml-1 flex-1 max-[359px]:px-2" />
        ) : (
          <Link href={`/marketplace/operators/${o.slug}`} className={buttonClass("primary", "lg", "ml-1 flex-1")}>
            Meet the operator
          </Link>
        )}
      </ActionBar>
    </div>
  );
}

const ANCHOR = "scroll-mt-32";

const SECTIONS = [
  ["overview", "Overview"],
  ["financials", "Financials"],
  ["risks", "Risks"],
  ["exit", "Exit"],
  ["timeline", "Timeline"],
  ["updates", "Updates"],
  ["documents", "Documents"],
  ["location", "Location"],
] as const;

function H2({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h2 id={id} className="font-display text-[1.5rem] leading-tight text-ink-900">
        {children}
      </h2>
      {sub && <p className="mt-1 max-w-[70ch] text-sm text-ink-600">{sub}</p>}
    </div>
  );
}

function Figures({ d }: { d: Development }) {
  const past = d.status === "Completed";
  const rows: [string, number, Evidence][] = [
    ["Purchase price", d.purchasePrice, "verified"],
    ["Refurbishment or build budget", d.refurbBudget, "self"],
    ["Fees, finance costs and contingency", d.otherCosts, "self"],
  ];
  return (
    <section id="financials" aria-labelledby="h-figures" className={ANCHOR}>
      <H2 id="h-figures" sub={past ? "What the project cost and how it was paid for." : "The funding needed is worked out from the costs, so the numbers always add up."}>
        Financials
      </H2>
      <EvidenceLegend className="mb-4" />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
        <table className="w-full text-sm">
          <caption className="sr-only">Cost stack and funding</caption>
          <tbody>
            {rows.map(([k, v, e]) => (
              <tr key={k} className="border-b border-line">
                <th scope="row" className="px-4 py-3 text-left font-normal text-ink-700">
                  {k}
                  <span className="mt-1 block sm:hidden">
                    <EvidenceBadge evidence={e} compact />
                  </span>
                </th>
                <td className="hidden px-4 py-3 sm:table-cell">
                  <EvidenceBadge evidence={e} compact />
                </td>
                <td className="num whitespace-nowrap px-4 py-3 text-right font-semibold text-ink-900">{formatPounds(v)}</td>
              </tr>
            ))}
            <tr className="border-b border-line bg-paper">
              <th scope="row" className="px-4 py-3 text-left font-semibold">
                Total cost
              </th>
              <td className="hidden sm:table-cell" />
              <td className="num whitespace-nowrap px-4 py-3 text-right font-semibold">{formatPounds(totalCost(d))}</td>
            </tr>
            <tr className="border-b border-line">
              <th scope="row" className="px-4 py-3 text-left font-normal text-ink-700">
                Operator&rsquo;s own money
                <span className="mt-1 block sm:hidden">
                  <EvidenceBadge evidence="self" compact />
                </span>
              </th>
              <td className="hidden px-4 py-3 sm:table-cell">
                <EvidenceBadge evidence="self" compact />
              </td>
              <td className="num whitespace-nowrap px-4 py-3 text-right font-semibold">−{formatPounds(d.operatorContribution)}</td>
            </tr>
            <tr className="border-b border-line">
              <th scope="row" className="px-4 py-3 text-left font-normal text-ink-700">
                Existing borrowing
                <span className="mt-1 block sm:hidden">
                  <EvidenceBadge evidence="verified" compact />
                </span>
              </th>
              <td className="hidden px-4 py-3 sm:table-cell">
                <EvidenceBadge evidence="verified" compact />
              </td>
              <td className="num whitespace-nowrap px-4 py-3 text-right font-semibold">{d.existingBorrowing ? `−${formatPounds(d.existingBorrowing)}` : "None"}</td>
            </tr>
            <tr className="bg-night text-white">
              <th scope="row" className="px-4 py-3 text-left font-semibold">
                {past ? "Borrowed from private investors" : "Total funding needed"}
              </th>
              <td className="hidden sm:table-cell" />
              <td className="num whitespace-nowrap px-4 py-3 text-right text-lg font-semibold">{formatPounds(d.fundingRequired)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-4">
        <Fig label="Finished value (GDV)" value={compactPounds(d.gdv)} note="Operator’s figure, self-reported" />
        <Fig label="Loan to GDV" value={ratioPercent(loanToGdv(d))} note="All borrowing ÷ finished value" />
        <Fig label="Loan to cost" value={ratioPercent(loanToCost(d))} note="All borrowing ÷ total cost" />
        <Fig label="Operator's share" value={percent(operatorShare(d))} note="Own money ÷ total cost" />
      </dl>
      <details className="fold mt-4 text-sm">
        <summary>{past ? "What the borrowing paid for" : "What the funding would pay for"}</summary>
        <UseOfFunds d={d} />
      </details>
    </section>
  );
}

function Fig({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-white p-4">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="num mt-1 text-xl font-semibold text-ink-900">{value}</dd>
      <dd className="text-xs text-ink-500">{note}</dd>
    </div>
  );
}

function UseOfFunds({ d }: { d: Development }) {
  const data = d.useOfFunds.map((m, i) => ({ ...m, color: FUND_COLOURS[i % FUND_COLOURS.length] }));
  return (
      <div className="mt-2 flex flex-col items-center gap-6 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:flex-row">
        <DonutChart data={data} />
        <ul className="w-full flex-1 space-y-3">
          {data.map((m) => (
            <li key={m.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-ink-700">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} aria-hidden="true" />
                {m.label}
              </span>
              <span className="num whitespace-nowrap font-semibold text-ink-900">
                {formatPounds(m.amount)} <span className="font-normal text-ink-500">({percent(m.amount / d.fundingRequired)})</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
  );
}

function Scenarios({ d }: { d: Development }) {
  const rows = downsideTable(d);
  const fall = breakEvenFall(d);
  const refinance = d.exit.route === "Refinance";
  const how = refinance
    ? `Assumes a refinance lender would lend ${percent(exitRate(d))} of the finished value. A refinance may be offered on worse terms, or not at all. That loan would repay ${d.existingBorrowing ? "the existing borrowing first, then " : ""}private capital.`
    : `Assumes a sale at the finished value less about ${percent(SALE_COST_RATE)} in agent and legal costs. A sale may take longer or achieve less. That would repay ${d.existingBorrowing ? "the existing borrowing first, then " : ""}private capital.`;
  return (
    <section id="exit" aria-labelledby="h-exit" className={ANCHOR}>
      <H2 id="h-exit" sub={`How the operator plans to repay: ${d.exit.detail}`}>
        Exit
      </H2>
      <h3 className="text-lg font-semibold text-ink-900">What the exit repays if values fall</h3>
      <p className="mb-4 mt-1 max-w-[70ch] text-sm text-ink-600">
        {how} Principal only: interest, fees and the cost of any delay are left out{refinance && ", and so is whether the rent would support the loan"}. The real cushion is
        smaller. This is not a forecast.
      </p>
      {/* Phones show the two columns that answer the question; the tool below shows how each figure is made. */}
      <div role="region" aria-label="Downside table" tabIndex={0} className="relative overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
        <table className="w-full text-sm" data-testid="downside-table">
          <thead>
            <tr className="border-b border-line bg-paper text-left text-xs text-ink-500">
              <th scope="col" className="px-4 py-2.5 font-medium">Finished value</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium max-sm:hidden">{refinance ? `Refinance at ${percent(exitRate(d))}` : "Sale less costs"}</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium max-sm:hidden">{d.existingBorrowing ? "Borrowing to repay" : "Private capital to repay"}</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Left over or short</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.fall} className={cx("border-b border-line last:border-b-0", r.surplus < 0 && "bg-rust-50")}>
                <th scope="row" className="px-4 py-3 text-left font-normal text-ink-700">
                  <span className="num font-semibold text-ink-900">{formatPounds(r.finishedValue)}</span>
                  <span className="block text-xs text-ink-500">{r.fall === 0 ? "As valued" : `Values fall ${percent(r.fall)}`}</span>
                </th>
                <td className="num px-4 py-3 text-right max-sm:hidden">{formatPounds(r.exitProceeds)}</td>
                <td className="num px-4 py-3 text-right max-sm:hidden">{formatPounds(r.principal + r.existingBorrowing)}</td>
                <td className={cx("num whitespace-nowrap px-4 py-3 text-right font-semibold", r.surplus < 0 ? "text-rust-700" : "text-ink-900")}>
                  {r.surplus >= 0 ? `+${formatPounds(r.surplus)}` : `−${formatPounds(-r.surplus)} short`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-700" data-testid="break-even">
        {fall > 0 ? (
          <>
            Break-even: if the finished value falls more than <b className="num">{percent(fall)}</b> (below <b className="num">{formatPounds(breakEvenValue(d))}</b>), the
            exit would not repay all private capital, before interest and fees.
          </>
        ) : (
          <>Even at the planned value, the exit would not repay all private capital. The listing does not show how that gap is covered: treat it as a warning sign.</>
        )}
        {refinance && fall > 0 && " This looks at the value only. Test the rent below."}
      </p>
      <div className="mt-8 border-t border-line pt-6">
        <SensitivityPanel d={d} />
      </div>
    </section>
  );
}

function Timeline({ d }: { d: Development }) {
  return (
    <section id="timeline" aria-labelledby="h-time" className={ANCHOR}>
      <H2 id="h-time" sub={`Planned duration ${d.durationMonths} months. Dates are entered by the operator.`}>
        Timeline
      </H2>
      <ol className="relative ml-3 border-l-2 border-line">
        {d.timeline.map((t) => (
          <li key={t.label} className="relative pb-6 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className={cx(
                "absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2",
                t.state === "done" ? "border-ink-800 bg-ink-800" : t.state === "current" ? "border-teal-600 bg-white" : "border-ink-300 bg-white",
              )}
            />
            <p className="text-xs text-ink-500">{formatDate(t.date)}</p>
            <p className={cx("font-medium", t.state === "next" ? "text-ink-600" : "text-ink-900")}>
              {t.label}
              {t.state === "current" && <span className="ml-2 rounded-md bg-teal-50 px-2 py-0.5 text-xs text-teal-700">In progress</span>}
              {t.state === "done" && <span className="sr-only"> (done)</span>}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Updates({ d }: { d: Development }) {
  if (d.updates.length === 0) return null;
  const series = [...d.updates].reverse().map((u) => ({ month: u.month.split(" ")[0].slice(0, 3), progress: u.progress }));
  return (
    <section id="updates" aria-labelledby="h-updates" className={ANCHOR}>
      <H2 id="h-updates" sub="Monthly updates posted by the operator. Investors on the loan confirm or query each one.">
        Construction updates
      </H2>
      {series.length > 1 && (
        <div className="mb-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
          <p className="mb-2 text-sm font-medium text-ink-900">Progress</p>
          <ProgressChart data={series} />
        </div>
      )}
      <UpdateList updates={d.updates.slice(0, 1)} />
      {d.updates.length > 1 && (
        <details className="fold mt-3 text-sm">
          <summary>
            {d.updates.length - 1} earlier {d.updates.length === 2 ? "update" : "updates"}
          </summary>
          <div className="mt-2">
            <UpdateList updates={d.updates.slice(1)} />
          </div>
        </details>
      )}
    </section>
  );
}

function UpdateList({ updates }: { updates: Development["updates"] }) {
  return (
      <ul className="space-y-4">
        {updates.map((u) => (
          <li key={u.month} className="grid gap-4 overflow-hidden rounded-[var(--radius-card)] border border-line bg-white sm:grid-cols-[11rem_1fr]">
            {u.photo && (
              <div className="aspect-[4/3] bg-paper-2 sm:aspect-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/photos/${u.photo}-sm.webp`} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
            )}
            <div className="p-4 sm:pl-0">
              <p className="text-xs text-ink-500">{u.month}</p>
              <p className="font-semibold text-ink-900">{u.title}</p>
              <p className="mt-1 text-sm text-ink-700">{u.text}</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                  <div className="h-full rounded-full bg-teal-500" style={{ width: `${u.progress}%` }} />
                </div>
                <span className="num text-xs text-ink-600">{u.progress}% complete</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
  );
}

/** Where the money stands. Agreed, paid over, repaid and still wanted are four different things. */
function Funding({ d }: { d: Development }) {
  const l = fundingLedger(d);
  const amount = "num font-display text-[2.2rem] leading-tight text-ink-900";
  if (l.stillSought === null) {
    const past = d.status === "Completed";
    return (
      <div data-testid="funding">
        <p className="text-sm text-ink-600">{past ? "Borrowed for this project" : "Total funding needed"}</p>
        <p className={amount}>{formatPounds(l.requirement)}</p>
        {past && l.recorded ? (
          <p className="mt-1 text-sm text-ink-700">
            {formatPounds(l.repaid)} repaid, {formatPounds(l.outstanding)} outstanding, confirmed by both sides. This project is finished and is not seeking money.
          </p>
        ) : (
          <p className="mt-1 text-sm text-ink-700">
            {past ? "This project is finished and is not seeking money. " : "The operator says all of it has been agreed. "}
            Self-reported: no loan on it is recorded here by both sides.
          </p>
        )}
      </div>
    );
  }
  return (
    <div data-testid="funding">
      <p className="text-sm text-ink-600">Still sought</p>
      <p className={amount}>{formatPounds(l.stillSought)}</p>
      <dl className="mt-3 space-y-1.5 text-sm">
        <Row k="Total needed" v={formatPounds(l.requirement)} />
        <Row k={`Confirmed by both sides${l.investors ? `, ${l.investors} investors` : ""}`} v={l.recorded ? formatPounds(l.confirmed) : "None recorded"} />
      </dl>
      {l.recorded && (
        <details className="fold mt-1 text-sm">
          <summary>Where the {formatPounds(l.confirmed)} stands</summary>
          <dl className="space-y-1.5 pb-1">
            <Row k="Received by the operator" v={formatPounds(l.received)} />
            <Row k="Agreed but not paid over" v={formatPounds(l.undrawn)} />
            <Row k="Capital repaid" v={formatPounds(l.repaid)} />
            <Row k="Capital outstanding" v={formatPounds(l.outstanding)} />
          </dl>
          <p className="mt-2 text-xs text-ink-600">Each loan is recorded against this development, so it counts towards the {formatPounds(l.requirement)}.</p>
        </details>
      )}
    </div>
  );
}

/** Always the demonstration dialog: nothing is sent. */
function Interest({ d, className }: { d: Development; className?: string }) {
  return (
    <DemoActionButton what="Expressing interest" simulate={{ href: `/demo/introductions?start=${d.slug}`, label: "Try it in the simulation" }} className={buttonClass("primary", "lg", className)}>
      Express interest
    </DemoActionButton>
  );
}

function FundingCard({ d, o }: { d: Development; o: Operator }) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start" aria-label="Funding summary">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <Funding d={d} />
        <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
          {d.status !== "Completed" && <Row k="Smallest loan considered" v={formatPounds(d.minimumParticipation)} />}
          <Row k={d.status === "Completed" ? "Planned duration" : "Duration"} v={`${d.durationMonths} months`} />
          <Row k={d.status === "Completed" ? "Security" : "Security offered"} v={d.security} />
          <Row k="Exit" v={d.exit.route} />
          <Row k="Listed" v={formatDate(d.listed)} />
        </dl>
        {d.status === "Seeking capital" ? (
          <Interest d={d} className="mt-5 w-full max-lg:hidden" />
        ) : (
          <p className="mt-5 rounded-lg bg-paper p-3 text-center text-sm text-ink-700">{d.status}</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-ink-500">
          Terms, including any interest, are agreed privately between investor and operator with their own solicitors. We never set, show or
          recommend rates, and we never hold or move money. You could lose some or all of the money you lend.
        </p>
      </div>

      <Link href={`/marketplace/operators/${o.slug}`} className="lift block rounded-[var(--radius-card)] border border-line bg-white p-5">
        <div className="flex items-center gap-4">
          <Portrait slug={o.slug} name={o.lead.name} className="size-20 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-snug text-ink-900">{o.lead.name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-600">
              <CompanyMark operator={o} size={20} /> {o.company}
            </p>
            <Stars value={averageRating(o)} count={o.reviews.length} className="mt-1" />
          </div>
        </div>
        <RepaidLine o={o} className="mb-1.5 mt-4" />
        <RepaymentStrip o={o} />
        <p className="mt-2.5 text-sm text-ink-600">
          {o.yearsExperience} years in property, {o.completed} projects completed (self-reported)
        </p>
        <div className="mt-3">
          <OperatorFlags o={o} />
        </div>
        <p className="mt-3 text-sm font-semibold text-teal-600">View {o.lead.name.split(" ")[0]}&rsquo;s profile</p>
      </Link>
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
