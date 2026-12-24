import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, FileText, HardHat, Lock, MapPin, TriangleAlert } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  DEVELOPMENTS,
  averageRating,
  compactPounds,
  developmentBySlug,
  breakEvenFall,
  breakEvenValue,
  committedOn,
  downsideTable,
  exitRate,
  SALE_COST_RATE,
  loanToGdv,
  loanToCost,
  onTimeRate,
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
import { Avatar, EvidenceBadge, EvidenceLegend, Stars, Tag } from "@/components/market/primitives";
import { BeforeAfter, Gallery } from "@/components/market/gallery";
import { DemoActionButton, SaveButton } from "@/components/market/actions";
import { DonutChart, ProgressChart } from "@/components/market/charts";
import { OperatorFlags, statusTone } from "@/components/market/cards";
import { UkMap } from "@/components/market/uk-map";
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
    <PublicPage>
      <Suspense fallback={<PageSkeleton label="Loading the development" />}>
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}

const FUND_COLOURS = ["var(--color-ink-800)", "var(--color-brick-500)", "var(--color-ink-300)"];

async function Content({ params }: { params: PageProps<"/marketplace/developments/[slug]">["params"] }) {
  const { slug } = await params;
  const d = developmentBySlug(slug);
  if (!d) notFound();
  const o = operatorBySlug(d.operatorSlug)!;
  const photos = Array.from(new Set(d.photos));

  return (
    <div className="wrap pb-20 pt-6">
      <Link href="/marketplace" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900">
        <ChevronLeft size={16} aria-hidden="true" /> All developments
      </Link>
      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex flex-wrap items-center gap-1.5">
            <Tag>{d.strategy}</Tag>
            <Tag>{d.propertyType}</Tag>
            <Tag>{d.stage}</Tag>
            <Tag tone={statusTone(d.status)}>{d.status}</Tag>
            <Tag tone="warn">Fictional example</Tag>
          </p>
          <h1 className="mt-3 font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.6rem]">{d.title}</h1>
          <p className="mt-1 flex items-center gap-1 text-ink-600">
            <MapPin size={15} aria-hidden="true" /> {placeLabel(d.place, true)}, {d.place.district}
          </p>
        </div>
        <SaveButton kind="developments" slug={d.slug} name={d.title} variant="full" />
      </div>

      <div className="mt-6">
        <Gallery photos={photos} title={d.title} />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="h-about">
            <H2 id="h-about">About this development</H2>
            <p className="max-w-[65ch] text-lg leading-relaxed text-ink-800">{d.summary}</p>
            <p className="mt-3 max-w-[70ch] leading-relaxed text-ink-700">{d.description}</p>
          </section>

          <Figures d={d} />
          <UseOfFunds d={d} />
          <Scenarios d={d} />
          <SensitivityPanel d={d} />

          <section aria-labelledby="h-risks">
            <H2 id="h-risks" sub="What could go wrong, and what the operator says they have done about it. Mitigations reduce risk; they do not remove it.">
              Risks
            </H2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {d.risks.map((r) => (
                <li key={r.title} className="rounded-lg border border-line bg-white p-4">
                  <p className="flex items-center gap-2 font-medium text-ink-900">
                    <TriangleAlert size={15} className="text-amber-600" aria-hidden="true" />
                    {r.title}
                  </p>
                  <p className="mt-1.5 text-sm text-ink-700">{r.detail}</p>
                  <p className="mt-2 text-sm text-ink-600">
                    <span className="font-medium text-ink-800">Mitigation: </span>
                    {r.mitigation}
                  </p>
                </li>
              ))}
            </ul>
          </section>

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

          <section aria-labelledby="h-docs">
            <H2 id="h-docs" sub="Documents are listed with how each one was checked. In the demonstration they cannot be opened.">
              Documents
            </H2>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-white">
              {d.documents.map((doc) => (
                <li key={doc.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <FileText size={18} className="text-ink-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink-900">{doc.name}</span>
                    <span className="text-xs text-ink-500">
                      {doc.kind}, {doc.pages} pages
                    </span>
                  </span>
                  <EvidenceBadge evidence={doc.evidence} compact />
                  <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                    <Lock size={12} aria-hidden="true" /> Locked in the demo
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="h-where" className="grid gap-6 md:grid-cols-2">
            <div>
              <H2 id="h-where">Location</H2>
              <UkMap developments={[d]} compact />
            </div>
            <div>
              <H2 id="h-contractor">Contractor</H2>
              <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
                <p className="flex items-center gap-2 font-semibold text-ink-900">
                  <HardHat size={17} aria-hidden="true" /> {d.contractor.name}
                </p>
                <p className="mt-1 text-sm text-ink-600">{d.contractor.years} years trading</p>
                <p className="mt-2 text-sm text-ink-700">{d.contractor.note}</p>
                <p className="mt-3">
                  <EvidenceBadge evidence="self" compact />
                </p>
              </div>
            </div>
          </section>
        </div>

        <FundingCard d={d} o={o} />
      </div>
    </div>
  );
}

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
  const rows: [string, number, Evidence][] = [
    ["Purchase price", d.purchasePrice, "verified"],
    ["Refurbishment or build budget", d.refurbBudget, "self"],
    ["Fees, finance costs and contingency", d.otherCosts, "self"],
  ];
  return (
    <section aria-labelledby="h-figures">
      <H2 id="h-figures" sub="The funding need is worked out from the costs, so the numbers always add up.">
        The numbers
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
                Funding need
              </th>
              <td className="hidden sm:table-cell" />
              <td className="num whitespace-nowrap px-4 py-3 text-right text-lg font-semibold">{formatPounds(d.fundingRequired)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-4">
        <Fig label="Finished value (GDV)" value={compactPounds(d.gdv)} note="Independent valuer" />
        <Fig label="Loan to GDV" value={ratioPercent(loanToGdv(d))} note="All borrowing ÷ finished value" />
        <Fig label="Loan to cost" value={ratioPercent(loanToCost(d))} note="All borrowing ÷ total cost" />
        <Fig label="Operator's share" value={percent(operatorShare(d))} note="Own money ÷ total cost" />
      </dl>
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
    <section aria-labelledby="h-funds">
      <H2 id="h-funds" sub="What the new funding would pay for.">
        Use of funds
      </H2>
      <div className="flex flex-col items-center gap-6 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:flex-row">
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
          <li className="border-t border-line pt-3 text-sm text-ink-600">
            Exit: <span className="font-medium text-ink-900">{d.exit.route}.</span> {d.exit.detail}
          </li>
        </ul>
      </div>
    </section>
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
    <section aria-labelledby="h-scen">
      <H2 id="h-scen" sub={`${how} Principal only: interest, fees and the cost of any delay are left out, so the real cushion is smaller. This is not a forecast.`}>
        Downside: what the exit repays if values fall
      </H2>
      {/* Scrolls sideways on small screens, so it must be reachable by keyboard. */}
      <div role="region" aria-label="Downside table" tabIndex={0} className="relative overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
        <table className="stack w-full px-4 text-sm sm:px-0" data-testid="downside-table">
          <thead>
            <tr className="border-b border-line bg-paper text-left text-xs text-ink-500">
              <th scope="col" className="px-4 py-2.5 font-medium">Finished value</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">{refinance ? `Refinance at ${percent(exitRate(d))}` : "Sale less costs"}</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">{d.existingBorrowing ? "Borrowing to repay" : "Private capital to repay"}</th>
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
                <td data-label={refinance ? `Refinance at ${percent(exitRate(d))}` : "Sale less costs"} className="num px-4 py-3 text-right">{formatPounds(r.exitProceeds)}</td>
                <td data-label={d.existingBorrowing ? "Borrowing to repay" : "Private capital to repay"} className="num px-4 py-3 text-right">{formatPounds(r.principal + r.existingBorrowing)}</td>
                <td data-label="Left over or short" className={cx("num whitespace-nowrap px-4 py-3 text-right font-semibold", r.surplus < 0 ? "text-rust-700" : "text-ink-900")}>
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
      </p>
    </section>
  );
}

function Timeline({ d }: { d: Development }) {
  return (
    <section aria-labelledby="h-time">
      <H2 id="h-time" sub={`Planned duration ${d.durationMonths} months. A step counts only when both sides confirm it.`}>
        Timeline
      </H2>
      <ol className="relative ml-3 border-l-2 border-line">
        {d.timeline.map((t) => (
          <li key={t.label} className="relative pb-6 pl-6 last:pb-0">
            <span
              aria-hidden="true"
              className={cx(
                "absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2",
                t.state === "done" ? "border-signal-600 bg-signal-600" : t.state === "current" ? "border-brick-600 bg-white" : "border-ink-300 bg-white",
              )}
            />
            <p className="text-xs text-ink-500">{formatDate(t.date)}</p>
            <p className={cx("font-medium", t.state === "next" ? "text-ink-600" : "text-ink-900")}>
              {t.label}
              {t.state === "current" && <span className="ml-2 rounded-md bg-brick-50 px-2 py-0.5 text-xs text-brick-700">In progress</span>}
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
    <section aria-labelledby="h-updates">
      <H2 id="h-updates" sub="Monthly updates posted by the operator. Investors on the loan confirm or query each one.">
        Construction updates
      </H2>
      {series.length > 1 && (
        <div className="mb-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
          <p className="mb-2 text-sm font-medium text-ink-900">Progress</p>
          <ProgressChart data={series} />
        </div>
      )}
      <ul className="space-y-4">
        {d.updates.map((u) => (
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
                  <div className="h-full rounded-full bg-brick-500" style={{ width: `${u.progress}%` }} />
                </div>
                <span className="num text-xs text-ink-600">{u.progress}% complete</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Capital recorded so far, from the operator's loan book. Shown only while the listing is open. */
function Committed({ d }: { d: Development }) {
  const c = committedOn(d.slug);
  if (c.amount === 0 || d.status !== "Seeking capital") return null;
  return (
    <p className="mt-1 text-sm text-ink-600" data-testid="committed">
      Recorded on this project so far (fictional): {formatPounds(c.amount)}
      {c.investors ? ` from ${c.investors} investors` : ""}, confirmed by both sides.
    </p>
  );
}

function FundingCard({ d, o }: { d: Development; o: Operator }) {
  const rate = onTimeRate(o);
  return (
    <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start" aria-label="Funding summary">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-card)]">
        <p className="text-sm text-ink-600">Funding need</p>
        <p className="num font-display text-[2.2rem] leading-tight text-ink-900">{formatPounds(d.fundingRequired)}</p>
        <Committed d={d} />
        <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
          <Row k="Smallest loan considered" v={formatPounds(d.minimumParticipation)} />
          <Row k="Duration" v={`${d.durationMonths} months`} />
          <Row k="Security offered" v={d.security} />
          <Row k="Exit" v={d.exit.route} />
          <Row k="Listed" v={formatDate(d.listed)} />
        </dl>
        {d.status === "Seeking capital" ? (
          <DemoActionButton what="Expressing interest" simulate={{ href: `/demo/introductions?start=${d.slug}`, label: "Try it in the simulation" }} className="mt-5 h-11 w-full rounded-md bg-ink-900 text-sm font-semibold text-white hover:bg-ink-800">
            Express interest
          </DemoActionButton>
        ) : (
          <p className="mt-5 rounded-lg bg-paper p-3 text-center text-sm text-ink-700">{d.status}</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-ink-500">
          Terms, including any interest, are agreed privately between investor and operator with their own solicitors. We never set, show or
          recommend rates, and we never hold or move money. You could lose some or all of the money you lend.
        </p>
      </div>

      <Link href={`/marketplace/operators/${o.slug}`} className="lift block rounded-[var(--radius-card)] border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <Avatar operator={o} size={48} />
          <div>
            <p className="font-semibold text-ink-900">{o.company}</p>
            <p className="text-sm text-ink-600">{o.lead.name}</p>
          </div>
        </div>
        <Stars value={averageRating(o)} count={o.reviews.length} className="mt-3" />
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-xs text-ink-500">Years</dt>
            <dd className="num font-semibold">{o.yearsExperience}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">Completed</dt>
            <dd className="num font-semibold">{o.completed}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-500">On time</dt>
            <dd className="num font-semibold">{rate === null ? "—" : `${o.repaidOnTime}/${o.loansDue}`}</dd>
          </div>
        </dl>
        <div className="mt-3">
          <OperatorFlags o={o} />
        </div>
        <p className="mt-3 text-sm font-semibold text-brick-600">View full track record</p>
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
