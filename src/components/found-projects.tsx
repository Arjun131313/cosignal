import Link from "next/link";
import { Bookmark } from "lucide-react";
import type { FoundListingRow, FoundOperatorRow, OperatorRecordRow, ShownPicture } from "@/lib/database.types";
import { borrowingPercent, explainFit, freshness, recordLine } from "@/lib/discover";
import { formatDate, formatPounds } from "@/lib/format";
import { saveAction, unsaveAction } from "@/app/app/discover/actions";
import { ActionForm } from "./action-form";
import { Picture } from "./picture";
import { Button, Card, cx } from "./ui";

/** Every figure is the operator's own. Amber marks a must-have that is missed; nothing here is green, because nothing here is a confirmed fact. */
export function FitNote({ project, className }: { project: FoundListingRow; className?: string }) {
  const { label, why, gaps } = explainFit(project);
  if (!label) return null;
  return (
    <div className={cx("rounded-lg border px-3 py-2 text-sm", project.fit === "missed" ? "border-amber-600/40 bg-amber-50" : "border-line bg-paper", className)}>
      <p className="font-semibold text-ink-900">{label}</p>
      {why && <p className="mt-0.5 text-ink-700">{why}</p>}
      {gaps.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-ink-700" aria-label="What does not fit">
          {gaps.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SaveButton({ kind, id, savedId, name }: { kind: "project" | "operator"; id: string; savedId: string | null; name: string }) {
  return (
    <ActionForm action={savedId ? unsaveAction : saveAction} label={`${savedId ? "Remove" : "Save"} ${name}`} keepValues>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="target" value={id} />
      {savedId && <input type="hidden" name="savedId" value={savedId} />}
      <Button type="submit" variant="secondary" size="sm" aria-label={`${savedId ? "Saved, press to remove" : "Save"}: ${name}`}>
        <Bookmark size={15} aria-hidden="true" className={cx(savedId && "fill-ink-900")} />
        {savedId ? "Saved" : "Save"}
      </Button>
    </ActionForm>
  );
}

function CompareLink({ href, on, name }: { href: string; on: boolean; name: string }) {
  return (
    <Link href={href} scroll={false} className="inline-flex min-h-8 items-center px-1 text-sm font-semibold text-ink-700 underline underline-offset-4" aria-label={`${on ? "Remove from compare" : "Compare"}: ${name}`}>
      {on ? "Remove from compare" : "Compare"}
    </Link>
  );
}

export function ProjectCard({ project: l, now, compare, picture }: { picture?: ShownPicture; project: FoundListingRow; now: number; compare?: { href: string; on: boolean } }) {
  const fresh = freshness(l, now);
  const borrowing = borrowingPercent(l);
  return (
    <Card className="flex h-full flex-col gap-4">
      {picture && <Picture picture={picture} alt="" className="aspect-[3/2] w-full rounded-lg" />}
      <div>
        <p className="flex flex-wrap gap-x-2 text-sm text-ink-500">
          <span>
            {l.strategy}, {l.town}, {l.region}
          </span>
          {fresh && <span className="font-semibold text-ink-900">{fresh}</span>}
        </p>
        <Link href={`/app/discover/${l.id}`} className="mt-1 block break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
          {l.title}
        </Link>
        <p className="mt-1 text-sm text-ink-700">{l.company_name ?? l.operator_name}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {[
          ["Funding sought", formatPounds(l.funding_sought)],
          ["Smallest loan", formatPounds(l.smallest_loan)],
          ["Loan length", `${l.duration_months} months`],
          ["Borrowing", borrowing === null ? "Not given" : `${borrowing}% of finished value`],
          ["Security offered", l.security],
          ["Plans to repay by", l.exit_route],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-ink-500">{k}</dt>
            <dd className="num font-semibold text-ink-900">{v}</dd>
          </div>
        ))}
      </dl>
      <FitNote project={l} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500">Self-reported. Published {formatDate(l.published_at)}.</p>
        <div className="flex flex-wrap items-center gap-2">
          {compare && <CompareLink {...compare} name={l.title} />}
          <SaveButton kind="project" id={l.id} savedId={l.saved_id} name={l.title} />
        </div>
      </div>
    </Card>
  );
}

export function OperatorCard({ operator: o, portrait, record, compare }: { operator: FoundOperatorRow; portrait?: ShownPicture; record?: OperatorRecordRow; compare?: { href: string; on: boolean } }) {
  const name = o.full_name ?? "Operator";
  const count = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
  return (
    <Card className="flex h-full flex-col gap-4">
      <div className="flex items-start gap-4">
        {portrait && <Picture picture={portrait} alt="" className="h-14 w-14 shrink-0 rounded-full" />}
        <div className="min-w-0">
        <Link href={`/operators/${o.id}`} className="block break-words text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
          {name}
        </Link>
        <p className="mt-1 text-sm text-ink-700">{[o.company_name, o.location].filter(Boolean).join(", ")}</p>
        </div>
      </div>
      <dl className="grid gap-2 text-sm">
        <div>
          <dt className="text-ink-500">Works in</dt>
          <dd className="text-ink-900">{o.regions.join(", ") || "Nothing listed yet"}</dd>
        </div>
        <div>
          <dt className="text-ink-500">Kinds of project</dt>
          <dd className="text-ink-900">{o.strategies.join(", ") || "Nothing listed yet"}</dd>
        </div>
        {record && (
          <div>
            <dt className="text-ink-500">Loan record</dt>
            <dd className="text-ink-900">{recordLine(record)}</dd>
          </div>
        )}
      </dl>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500">
          {count(o.open_projects, "open project")}, {count(o.past_projects, "past project")}, self-reported.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {compare && <CompareLink {...compare} name={name} />}
          <SaveButton kind="operator" id={o.id} savedId={o.saved_id} name={name} />
        </div>
      </div>
    </Card>
  );
}

export function Pages({ page, total, size, href }: { page: number; total: number; size: number; href: (page: number) => string }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return null;
  const link = "inline-flex min-h-10 items-center font-semibold text-ink-900 underline underline-offset-4";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 text-sm">
      {page > 1 ? <Link href={href(page - 1)} className={link}>Previous</Link> : <span />}
      <span className="text-ink-600">{`Page ${page} of ${last}`}</span>
      {page < last ? <Link href={href(page + 1)} className={link}>Next</Link> : <span />}
    </nav>
  );
}
