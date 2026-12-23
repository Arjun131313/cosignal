import Image from "next/image";
import type { OperatorPastProjectRow } from "@/lib/database.types";
import { formatDate, formatMonth, formatPounds } from "@/lib/format";
import { ENDINGS, endValueLabel, problemLabels, totalCost } from "@/lib/past-projects";
import { ReportForm } from "./report-form";
import { Card, SectionTitle } from "./ui";

/** One project as a reader sees it. Facts as typed by the operator: no gain, margin or return is worked out. */
export function PastProject({ p, heading, headingLevel: H = "h3" }: { p: Omit<OperatorPastProjectRow, "added_at">; heading?: string; headingLevel?: "h2" | "h3" }) {
  const problems = problemLabels(p.problems);
  const figures: [string, string][] = [
    ["Bought for", formatPounds(p.purchase_price)],
    ["Works", formatPounds(p.works_cost)],
    ["Other costs", formatPounds(p.other_costs)],
    ["Total cost", formatPounds(totalCost(p))],
    ...(p.end_value ? ([[endValueLabel(p.ending), formatPounds(p.end_value)]] as [string, string][]) : []),
  ];
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <H className="break-words font-semibold text-ink-900">{heading ?? p.title}</H>
        <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-medium text-ink-700">Self-reported</span>
      </div>
      <p className="mt-0.5 text-sm text-ink-600">
        {p.strategy}, {p.property_type.toLowerCase()}, {p.town}, {p.region}. {formatMonth(p.started_on)} to {formatMonth(p.ended_on)}.
        {p.ending !== "none" && ` ${ENDINGS.find((e) => e.key === p.ending)!.label}.`}
      </p>
      {p.pictures.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label={`Photos of ${p.title}`}>
          {p.pictures.map((x) => (
            <li key={x.id}>
              <Image src={`/app/photos/${x.id}`} alt={`Photo: ${x.caption}`} width={480} height={360} unoptimized className="aspect-[4/3] w-full rounded-lg bg-ink-100 object-cover" />
              <p className="mt-1 break-words text-xs text-ink-600">{x.caption}</p>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-5">
        {figures.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-ink-600">{k}</dt>
            <dd className="num font-medium text-ink-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 text-sm">
        <p className="font-medium text-ink-900">What went badly</p>
        {problems.length ? (
          <ul className="mt-1 list-disc pl-5 text-rust-700">
            {problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-700">The operator did not report any problems. We have not checked this.</p>
        )}
      </div>
      {p.wording_removed ? (
        <p className="mt-2 text-sm italic text-ink-600">Staff removed the wording and photos after a report. The facts and figures stay.</p>
      ) : (
        p.story && <p className="mt-2 whitespace-pre-line break-words text-sm text-ink-700">{p.story}</p>
      )}
      {p.corrected_at && <p className="mt-2 text-xs text-ink-600">The operator last changed this on {formatDate(p.corrected_at)}. We keep the earlier figures, but they are not shown here.</p>}
    </div>
  );
}

export function PastProjects({
  projects,
  own,
  report,
}: {
  projects: OperatorPastProjectRow[];
  own: boolean;
  report: { action: (f: FormData) => Promise<void>; operatorId: string; done?: string; failed?: string };
}) {
  return (
    <Card>
      <SectionTitle>Past projects</SectionTitle>
      <p className="mb-4 text-sm text-ink-700">
        Typed in by the operator and not checked by us or by any lender. They are not part of the operator&apos;s loan track record, and past projects do not show how a new one will go.
      </p>
      <ul className="divide-y divide-line" aria-label="Past projects">
        {projects.map((p) => (
          <li key={p.id} id={`project-${p.id}`} className="py-5 first:pt-0 last:pb-0">
            <PastProject p={p} />
            {!own && <ReportForm action={report.action} hidden={{ operatorId: report.operatorId, projectId: p.id }} what="this project" done={report.done === p.id} failed={report.failed === p.id} compact />}
          </li>
        ))}
      </ul>
    </Card>
  );
}
