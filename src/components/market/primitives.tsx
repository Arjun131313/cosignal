import { BadgeCheck, CircleDashed, Handshake, Star } from "lucide-react";
import type { Evidence, Operator } from "@/lib/marketplace";
import { cx } from "../ui";
import { EagerPhoto } from "./eager-photo";

/** A self-hosted photo. Uses the small crop on cards and the large file where it fills the screen. */
export function Photo({
  stem,
  alt,
  size = "sm",
  className,
  priority,
  sizes,
}: {
  stem: string;
  alt: string;
  size?: "sm" | "lg";
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const src = size === "sm" ? `/photos/${stem}-sm.webp` : `/photos/${stem}.webp`;
  const img = {
    src,
    srcSet: size === "lg" ? `/photos/${stem}-sm.webp 720w, /photos/${stem}.webp 1400w` : undefined,
    sizes: size === "lg" ? (sizes ?? "(min-width: 1024px) 60vw, 100vw") : undefined,
    alt,
    decoding: "async" as const,
    className: cx("h-full w-full object-cover", className),
  };
  if (priority) return <EagerPhoto {...img} />;
  // Plain <img>: the files are already resized WebP, so no image service (and no extra cost) is needed.
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...img} alt={alt} loading="lazy" />;
}

/** A person's photo, or the company's mark when there is none. */
export function Avatar({ operator, size = 44, ring }: { operator: Operator; size?: number; ring?: boolean }) {
  const p = operator.lead.photo;
  const style = { width: size, height: size };
  if (p)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/photos/${p}.webp`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        style={style}
        className={cx("shrink-0 rounded-full object-cover", ring && "ring-2 ring-white")}
      />
    );
  return <CompanyMark operator={operator} size={size} ring={ring} />;
}

export function CompanyMark({ operator, size = 44, ring }: { operator: Operator; size?: number; ring?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, background: operator.tint, fontSize: size * 0.36 }}
      className={cx("grid shrink-0 place-items-center rounded-full font-semibold tracking-tight text-white", ring && "ring-2 ring-white")}
    >
      {operator.initials}
    </span>
  );
}

export const EVIDENCE: Record<Evidence, { label: string; short: string; cls: string; dot: string; explain: string }> = {
  verified: {
    label: "Independently verified",
    short: "Verified",
    cls: "bg-sky-50 text-sky-700 ring-sky-700/20",
    dot: "bg-sky-600",
    explain: "Checked against an independent source, such as Companies House or a document we reviewed.",
  },
  both: {
    label: "Confirmed by both sides",
    short: "Both confirmed",
    cls: "bg-signal-50 text-signal-700 ring-signal-600/25",
    dot: "bg-signal-600",
    explain: "The operator and the investor each confirmed it on their own account.",
  },
  self: {
    label: "Self-reported",
    short: "Self-reported",
    cls: "bg-ink-100 text-ink-700 ring-ink-300/60",
    dot: "bg-ink-400",
    explain: "Entered by the operator and not checked by anyone else.",
  },
};

export function EvidenceBadge({ evidence, compact }: { evidence: Evidence; compact?: boolean }) {
  const e = EVIDENCE[evidence];
  const Icon = evidence === "verified" ? BadgeCheck : evidence === "both" ? Handshake : CircleDashed;
  return (
    <span title={e.explain} className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", e.cls)}>
      <Icon size={12} aria-hidden="true" />
      {compact ? e.short : e.label}
    </span>
  );
}

export function EvidenceLegend({ className }: { className?: string }) {
  return (
    <ul className={cx("flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600", className)} aria-label="How we know each figure">
      {(["verified", "both", "self"] as Evidence[]).map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className={cx("h-2 w-2 rounded-full", EVIDENCE[k].dot)} aria-hidden="true" />
          {EVIDENCE[k].label}
        </li>
      ))}
    </ul>
  );
}

export function Stars({ value, count, size = 14, className }: { value: number | null; count?: number; size?: number; className?: string }) {
  if (value === null) return <span className={cx("text-xs text-ink-500", className)}>No reviews yet</span>;
  return (
    <span className={cx("inline-flex items-center gap-1 text-sm", className)}>
      <span className="sr-only">
        Rated {value.toFixed(1)} out of 5{count !== undefined ? ` from ${count} reviews` : ""}
      </span>
      <span aria-hidden="true" className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-500 text-amber-500" : "fill-ink-200 text-ink-200"} />
        ))}
      </span>
      <span aria-hidden="true" className="font-semibold text-ink-900">
        {value.toFixed(1)}
      </span>
      {count !== undefined && (
        <span aria-hidden="true" className="text-ink-500">
          ({count})
        </span>
      )}
    </span>
  );
}

/** A labelled figure with an optional evidence tier. */
export function Figure({ label, value, evidence, hint, className }: { label: string; value: React.ReactNode; evidence?: Evidence; hint?: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="num mt-0.5 text-lg font-semibold text-ink-900">{value}</dd>
      {evidence && (
        <dd className="mt-1">
          <EvidenceBadge evidence={evidence} compact />
        </dd>
      )}
      {hint && <dd className="mt-1 text-xs text-ink-500">{hint}</dd>}
    </div>
  );
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "warn" | "bad" | "good" | "dark" }) {
  const t = {
    plain: "bg-white/90 text-ink-800 ring-ink-200",
    warn: "bg-amber-50 text-amber-700 ring-amber-600/30",
    bad: "bg-rust-50 text-rust-700 ring-rust-600/30",
    good: "bg-signal-50 text-signal-700 ring-signal-600/25",
    dark: "bg-night/80 text-white ring-white/10",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", t)}>{children}</span>;
}
