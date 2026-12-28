import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PhotoStrip } from "./photo-strip";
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
import { Avatar, Portrait, RepaymentStrip, Stars, Tag } from "./primitives";
import { OperatorFlags, RepaidLine } from "./operator-facts";
import { CompareButton, SaveButton } from "./actions";
import { cx } from "../ui";

export { OperatorFlags } from "./operator-facts";

export function statusTone(s: Development["status"]) {
  return s === "Completed" ? "dark" : "plain";
}

const CARD = "lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white";

export function DevelopmentCard({ d, layout = "grid", priority }: { d: Development; layout?: "grid" | "list"; priority?: boolean }) {
  const o = operatorBySlug(d.operatorSlug)!;
  const list = layout === "list";
  return (
    <article className={cx(CARD, list && "sm:grid sm:grid-cols-[22rem_1fr]")}>
      <div className={cx("relative overflow-hidden bg-paper-2", list ? "aspect-[4/3] sm:aspect-auto sm:h-full" : "aspect-[4/3]")}>
        <PhotoStrip stems={Array.from(new Set(d.photos))} href={`/marketplace/developments/${d.slug}`} name={d.title} priority={priority} />
        <div className="pointer-events-none absolute left-3 z-[2] right-14 top-3 flex flex-wrap gap-1.5">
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
  const devs = developmentsFor(o.slug);
  // The front of every building comes before the second photo of any of them.
  const photos = Array.from(new Set([...devs.map((d) => d.photos[0]), ...devs.flatMap((d) => d.photos)])).slice(0, 5);
  const open = devs.filter((d) => d.status === "Seeking capital");
  const level = verificationLevel(o);
  const list = layout === "list";
  return (
    <article className={cx(CARD, list && "sm:grid sm:grid-cols-[20rem_1fr]")}>
      <div className={cx("relative overflow-hidden bg-paper-2", list ? "aspect-[2/1] sm:aspect-auto sm:h-full" : "aspect-[5/2] sm:aspect-[2/1]")}>
        {photos.length > 0 && <PhotoStrip stems={photos} href={`/marketplace/operators/${o.slug}`} name={`work by ${o.company}`} priority={priority} dots="right" />}
        <div className="absolute right-3 top-3 z-10">
          <SaveButton kind="operators" slug={o.slug} name={o.company} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5 pt-0">
        <div className={cx("relative z-[1] flex items-end justify-between gap-3", list ? "-mt-10 sm:mt-5" : "-mt-10")}>
          <Portrait slug={o.slug} className="size-20 rounded-2xl ring-4 ring-white" />
          <Stars value={averageRating(o)} count={o.reviews.length} className="pb-0.5" />
        </div>
        <h3 className="mt-3 font-display text-[1.1rem] leading-snug text-ink-900">
          <Link href={`/marketplace/operators/${o.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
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
          <p className="mb-1 mt-2.5 text-sm text-ink-600">
            {o.yearsExperience} years in property, {o.completed} projects completed (self-reported)
          </p>
          <p className={cx("mb-3 flex items-center gap-1.5 text-sm", level === "All checks passed" ? "text-sky-700" : "text-amber-700")}>
            <ShieldCheck size={16} aria-hidden="true" />
            {level} (simulated)
          </p>
          <OperatorFlags o={o} />
          <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
            {open.length ? (
              <p className="leading-tight">
                <span className="num block font-semibold text-ink-900">Loans from {compactPounds(Math.min(...open.map((d) => d.minimumParticipation)))}</span>
                <span className="text-sm text-ink-600">Self-reported, capital at risk</span>
              </p>
            ) : (
              <p className="text-sm text-ink-600">Nothing open now</p>
            )}
            <span className="relative z-10 shrink-0">
              <CompareButton slug={o.slug} name={o.company} />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
