import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import {
  averageRating,
  compactPounds,
  developmentsFor,
  loanToGdv,
  operatorBySlug,
  ratioPercent,
  placeLabel,
  securityShort,
  verificationLevel,
  type Development,
  type Operator,
} from "@/lib/marketplace";
import { Avatar, CompanyMark, Photo, Portrait, RepaymentStrip, Stars, Tag } from "./primitives";
import { OperatorFlags, RepaidLine } from "./operator-facts";
import { CompareButton, SaveButton } from "./actions";
import { cx } from "../ui";

export { OperatorFlags } from "./operator-facts";

export function statusTone(s: Development["status"]) {
  return s === "Completed" ? "dark" : "plain";
}

const CARD = "lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white";
const ZOOM = "transition-transform duration-500 group-hover:scale-[1.03]";

export function DevelopmentCard({ d, layout = "grid", priority }: { d: Development; layout?: "grid" | "list"; priority?: boolean }) {
  const o = operatorBySlug(d.operatorSlug)!;
  const list = layout === "list";
  return (
    <article className={cx(CARD, list && "sm:grid sm:grid-cols-[22rem_1fr]")}>
      <div className={cx("relative overflow-hidden bg-paper-2", list ? "aspect-[4/3] sm:aspect-auto sm:h-full" : "aspect-[4/3]")}>
        <Photo stem={d.photos[0]} alt="" priority={priority} className={ZOOM} />
        <div className="absolute left-3 right-14 top-3 flex flex-wrap gap-1.5">
          <Tag tone="dark">{d.strategy}</Tag>
          {d.status !== "Seeking capital" && <Tag tone={statusTone(d.status)}>{d.status}</Tag>}
        </div>
        <div className="absolute right-3 top-3 z-10">
          <SaveButton kind="developments" slug={d.slug} name={d.title} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-sm text-ink-600">{placeLabel(d.place)}</p>
        <h3 className="mb-4 mt-0.5 font-display text-[1.15rem] leading-snug text-ink-900">
          <Link href={`/marketplace/developments/${d.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {d.title}
          </Link>
        </h3>
        <dl className="mt-auto flex flex-wrap items-end gap-x-8 gap-y-2">
          <Key big label={d.status === "Completed" ? "Borrowed" : "Needed"} value={compactPounds(d.fundingRequired)} />
          <Key label="Duration" value={`${d.durationMonths} months`} />
        </dl>
        <dl className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
          {(
            [
              ["Loan to end value", ratioPercent(loanToGdv(d))],
              ["Security offered", securityShort(d.security)],
              ["Smallest loan", compactPounds(d.minimumParticipation)],
              ["Plans to repay by", d.exit.route],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-ink-600">{label}</dt>
              <dd className="num text-right text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex items-center gap-2.5 text-sm">
          <Avatar operator={o} size={36} />
          <p className="min-w-0">
            <span className="block font-semibold text-ink-900">{o.lead.name}</span>
            <span className="block text-ink-600">{o.company}</span>
          </p>
        </div>
        <p className="mt-3 text-sm text-ink-600">Self-reported by the operator. Capital at risk.</p>
        {list && <p className="mt-3 line-clamp-2 text-ink-700">{d.summary}</p>}
      </div>
    </article>
  );
}

function Key({ label, value, big }: { label: string; value: React.ReactNode; big?: boolean }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className={cx("num font-display leading-tight text-ink-900", big ? "text-[1.6rem]" : "text-[1.05rem]")}>{value}</dd>
    </div>
  );
}

export function OperatorCard({ o, layout = "grid", priority }: { o: Operator; layout?: "grid" | "list"; priority?: boolean }) {
  const cover = developmentsFor(o.slug)[0]?.photos[0];
  const level = verificationLevel(o);
  const list = layout === "list";
  return (
    <article className={cx(CARD, list && "sm:grid sm:grid-cols-[20rem_1fr]")}>
      <div className={cx("relative overflow-hidden bg-paper-2", list ? "aspect-[2/1] sm:aspect-auto sm:h-full" : "aspect-[5/2] sm:aspect-[2/1]")}>
        {cover && <Photo stem={cover} alt="" priority={priority} className={ZOOM} />}
        <div className="absolute right-3 top-3 z-10">
          <SaveButton kind="operators" slug={o.slug} name={o.company} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5 pt-0">
        <div className={cx("relative z-[1] flex items-end justify-between gap-3", list ? "-mt-12 sm:mt-5" : "-mt-12")}>
          <Portrait slug={o.slug} className="size-24 rounded-2xl ring-4 ring-white" />
          <Stars value={averageRating(o)} count={o.reviews.length} className="pb-0.5" />
        </div>
        <h3 className="mt-3 flex items-center gap-2 font-display text-[1.15rem] leading-snug text-ink-900">
          <CompanyMark operator={o} size={26} />
          <Link href={`/marketplace/operators/${o.slug}`} className="min-w-0 after:absolute after:inset-0 focus-visible:outline-none">
            {o.company}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-ink-600">
          {o.lead.name}, {o.base.town}
        </p>
        <p className="mb-4 mt-2 text-ink-700">{o.headline}</p>
        <div className="mt-auto">
          <RepaidLine o={o} className="mb-1.5" />
          <RepaymentStrip o={o} />
          <p className="mb-3 mt-2.5 text-sm text-ink-600">
            {o.yearsExperience} years in property, {o.completed} projects completed (self-reported)
          </p>
          <OperatorFlags o={o} />
          <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <span className={cx("inline-flex items-center gap-1.5 text-sm", level === "All checks passed" ? "text-sky-700" : "text-amber-700")}>
              <ShieldCheck size={16} aria-hidden="true" />
              {level} (simulated)
            </span>
            <CompareButton slug={o.slug} name={o.company} />
          </div>
        </div>
      </div>
    </article>
  );
}
