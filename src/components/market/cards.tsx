import Link from "next/link";
import { AlertTriangle, MapPin, ShieldCheck } from "lucide-react";
import {
  averageRating,
  compactPounds,
  developmentsFor,
  disclosureScore,
  loanToGdv,
  onTimeRate,
  operatorBySlug,
  ratioPercent,
  placeLabel,
  securityShort,
  verificationLevel,
  type Development,
  type Operator,
} from "@/lib/marketplace";
import { Avatar, Photo, Stars, Tag } from "./primitives";
import { CompareButton, SaveButton } from "./actions";
import { cx } from "../ui";

export function statusTone(s: Development["status"]) {
  return s === "Completed" ? "dark" : "plain";
}

export function DevelopmentCard({ d, layout = "grid", priority }: { d: Development; layout?: "grid" | "list"; priority?: boolean }) {
  const o = operatorBySlug(d.operatorSlug)!;
  const list = layout === "list";
  return (
    <article className={cx("lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white", list && "sm:grid sm:grid-cols-[18rem_1fr]")}>
      <div className={cx("relative overflow-hidden bg-paper-2", list ? "aspect-[4/3] sm:aspect-auto sm:h-full" : "aspect-[4/3]")}>
        <Photo stem={d.photos[0]} alt="" priority={priority} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-3 right-14 top-3 flex flex-wrap gap-1.5">
          <Tag tone="dark">{d.strategy}</Tag>
          {d.stage !== d.strategy && <Tag tone="dark">{d.stage}</Tag>}
        </div>
        <div className="absolute right-3 top-3 z-10">
          <SaveButton kind="developments" slug={d.slug} name={d.title} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="flex items-center gap-1 text-xs text-ink-500">
          <MapPin size={12} aria-hidden="true" />
          {placeLabel(d.place)}
        </p>
        <h3 className="mt-1 text-[1.02rem] font-semibold leading-snug text-ink-900 mb-3">
          <Link href={`/marketplace/developments/${d.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {d.title}
          </Link>
        </h3>
        <p className="mb-3 mt-auto flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-ink-600">
          <span>
            Needs <span className="num text-lg font-semibold text-ink-900">{compactPounds(d.fundingRequired)}</span> for {d.durationMonths} months
          </span>
          {d.status !== "Seeking capital" && <Tag tone={statusTone(d.status)}>{d.status}</Tag>}
        </p>
        <dl className="mb-3 divide-y divide-line border-y border-line text-sm">
          {(
            [
              ["Loan to end value", ratioPercent(loanToGdv(d))],
              ["Security offered", securityShort(d.security)],
              ["Smallest loan", compactPounds(d.minimumParticipation)],
              ["Plans to repay by", d.exit.route],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 py-1.5">
              <dt className="text-ink-600">{label}</dt>
              <dd className="num text-right font-semibold text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="flex items-center gap-2 text-sm text-ink-700">
          <Avatar operator={o} size={26} />
          {o.company}
        </p>
        <p className="mt-2 text-xs text-ink-500">Self-reported by the operator. Capital at risk.</p>
        {list && <p className="mt-3 line-clamp-2 text-sm text-ink-600">{d.summary}</p>}
      </div>
    </article>
  );
}

export function OperatorFlags({ o }: { o: Operator }) {
  const flags: { text: string; tone: "warn" | "bad" }[] = [];
  if (o.defaults > 0) flags.push({ text: `${o.defaults} default on record`, tone: "bad" });
  if (o.disputes.open > 0) flags.push({ text: `${o.disputes.open} open dispute`, tone: "bad" });
  if (o.lateRepayments > 0) flags.push({ text: `${o.lateRepayments} late repayment${o.lateRepayments > 1 ? "s" : ""}`, tone: "warn" });
  const ds = disclosureScore(o);
  if (ds !== null && ds < 1) flags.push({ text: `${o.chargesRegistered - o.chargesRecorded} registered charge not shown`, tone: "warn" });
  if (flags.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Things to look at">
      {flags.map((f) => (
        <li key={f.text}>
          <Tag tone={f.tone}>
            <AlertTriangle size={11} aria-hidden="true" />
            {f.text}
          </Tag>
        </li>
      ))}
    </ul>
  );
}

export function OperatorCard({ o, layout = "grid" }: { o: Operator; layout?: "grid" | "list" }) {
  const cover = developmentsFor(o.slug)[0]?.photos[0];
  const rate = onTimeRate(o);
  const level = verificationLevel(o);
  return (
    <article className={cx("lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-white", layout === "list" && "sm:flex-row")}>
      <div className={cx("relative bg-paper-2", layout === "list" ? "h-32 sm:h-auto sm:w-56" : "h-28")}>
        {cover && <Photo stem={cover} alt="" className="opacity-95" />}
        <div className="absolute inset-0 bg-gradient-to-t from-night/25 to-transparent" />
        <div className="absolute right-3 top-3 z-10">
          <SaveButton kind="operators" slug={o.slug} name={o.company} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4 pt-0">
        <div className={cx("relative z-[1] -mt-7 flex items-end gap-3", layout === "list" && "sm:mt-4")}>
          <Avatar operator={o} size={56} ring />
          <Stars value={averageRating(o)} count={o.reviews.length} size={12} className="mb-1" />
        </div>
        <h3 className="mt-2 font-semibold text-ink-900">
          <Link href={`/marketplace/operators/${o.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {o.company}
          </Link>
        </h3>
        <p className="text-sm text-ink-600">
          {o.lead.name}, {o.base.town}
        </p>
        <p className="mt-2 line-clamp-2 text-sm text-ink-700">{o.headline}</p>
        <div className="min-h-3 flex-1" />
        <dl className="grid grid-cols-[auto_auto_auto] justify-between gap-x-3 gap-y-3 border-y border-line py-3 text-sm">
          <div>
            <dt className="whitespace-nowrap text-xs text-ink-500">Experience</dt>
            <dd className="num font-semibold">{o.yearsExperience} yrs</dd>
          </div>
          <div>
            <dt className="whitespace-nowrap text-xs text-ink-500">Completed</dt>
            <dd className="num font-semibold">{o.completed}</dd>
          </div>
          <div>
            <dt className="whitespace-nowrap text-xs text-ink-500">Repaid on time</dt>
            <dd className="num font-semibold">{rate === null ? "None due" : `${o.repaidOnTime} of ${o.loansDue}`}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-ink-500">Repayments confirmed by both sides. The rest is self-reported.</p>
        <div className="mt-3 space-y-2">
          <OperatorFlags o={o} />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className={cx("inline-flex items-center gap-1 text-xs font-medium", level === "All checks passed" ? "text-sky-700" : "text-amber-700")}>
              <ShieldCheck size={14} aria-hidden="true" />
              {level} <span className="font-normal text-ink-500">(simulated)</span>
            </span>
            <CompareButton slug={o.slug} name={o.company} />
          </div>
        </div>
      </div>
    </article>
  );
}
