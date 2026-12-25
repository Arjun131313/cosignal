import { BadgeCheck, CircleDashed, Handshake, Star } from "lucide-react";
import { repaymentCells, type Evidence, type Operator } from "@/lib/marketplace";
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

/** Computer-generated portraits, so no real person stands in for a fictional one. See /credits. */
export function Portrait({ slug, name, className, priority }: { slug: string; name?: string; className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/people/${slug}.webp`} alt={name ? `Example portrait of ${name}` : ""} width={640} height={640} loading={priority ? "eager" : "lazy"} decoding="async" className={cx("object-cover", className)} />
  );
}

/** The face of an operator, beside their name. The name is always in the text next to it. */
export function Avatar({ operator, size = 44, ring }: { operator: Operator; size?: number; ring?: boolean }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={cx("block shrink-0 overflow-hidden rounded-full bg-paper-2", ring && "ring-[3px] ring-white")}>
      <Portrait slug={operator.slug} className="h-full w-full" />
    </span>
  );
}

/** One simple mark for each fictional company, drawn on a 24 by 24 grid. */
const MARKS: Record<string, React.ReactNode> = {
  fernhollow: <path d="M12 20V6M12 10 7 6M12 10l5-4M12 15l-6-4.5M12 15l6-4.5" />,
  "ashgrove-vale": <path d="M3 18 9 7l4 7.5M10.5 18 15 10l6 8Z" />,
  harbourline: <path d="M7 11a5 5 0 0 1 10 0M4 11h16M5 15h14M8 19h8" />,
  copperwick: <path d="M12 4c4 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 1-5 5-9ZM12 13v5" />,
  larchmere: <path d="M12 4 7 11h10ZM12 9l-6 8h12ZM12 17v3" />,
  quillfield: <path d="M5 19C6 11 11 6 19 5c0 8-5 12-11 12M5 19l8-8" />,
  fenmarsh: <path d="M7 19V9M12 19V5M17 19v-8M4 19h16" />,
  "wyndle-hart": <path d="m4 7 4 10 4-8 4 8 4-10" />,
  saltmere: <path d="M4 12a8 8 0 0 1 16 0M4 12c2.7 2 5.3 2 8 0s5.3-2 8 0M6 17c2 1.5 4 1.5 6 0s4-1.5 6 0" />,
  brackenwold: <path d="M4 19v-8l4-4 4 4v8M12 11l4-4 4 4v8M3 19h18" />,
  gorsedene: <path d="M12 12c-4-2-4-7 0-8 4 1 4 6 0 8ZM12 12c2-4 7-4 8 0-1 4-6 4-8 0ZM12 12c4 2 4 7 0 8-4-1-4-6 0-8ZM12 12c-2 4-7 4-8 0 1-4 6-4 8 0Z" />,
};

export function CompanyMark({ operator, size = 40, className }: { operator: Operator; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, background: operator.tint }} className={cx("grid shrink-0 place-items-center rounded-[28%] text-white", className)}>
      <svg viewBox="0 0 24 24" width={size * 0.66} height={size * 0.66} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {MARKS[operator.slug]}
      </svg>
    </span>
  );
}

/** The one label for example people, companies and projects. The banner at the top of the page says what it means. */
export function DemoLabel({ children = "Demonstration profile", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/30", className)}>{children}</span>;
}

/**
 * Every loan that has reached its due date, one block each: emerald repaid on
 * time, amber repaid late, rust not repaid. Grouped by outcome, not by date.
 * Counts only loans both sides confirmed, so problems are as visible as successes.
 */
export function RepaymentStrip({ o, size = "sm", className }: { o: Operator; size?: "sm" | "lg"; className?: string }) {
  if (!o.loansDue) return <div aria-hidden="true" className={cx("rounded-sm border border-dashed border-ink-300", size === "lg" ? "h-7" : "h-3.5", className)} />;
  const cells = repaymentCells(o);
  return (
    <div aria-hidden="true" data-testid="repayment-strip" className={cx("flex", size === "lg" ? "h-7 gap-1" : "h-3.5 gap-[3px]", className)}>
      {cells.map((c, i) => (
        <span key={i} data-outcome={c} className={cx("min-w-0 flex-1 rounded-[3px]", c === "on-time" ? "bg-signal-600" : c === "late" ? "bg-amber-500" : "bg-rust-600")} />
      ))}
    </div>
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
    dark: "bg-night/85 text-white ring-white/10",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", t)}>{children}</span>;
}
