import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Info, Lock, ShieldAlert, ShieldCheck } from "lucide-react";

export function cx(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(" ");
}

export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  // Two keys (one per party) joined by the seal: the same shapes used for
  // every milestone in the app.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="6" y="14.5" width="20" height="3" rx="1.5" fill="var(--color-signal-600)" />
      <circle cx="8.5" cy="16" r="5.5" fill="currentColor" />
      <circle cx="23.5" cy="16" r="5.5" fill="currentColor" />
      <circle cx="8.5" cy="16" r="1.8" fill="var(--color-paper)" />
      <circle cx="23.5" cy="16" r="1.8" fill="var(--color-paper)" />
    </svg>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(variant: Variant = "primary", size: "sm" | "md" | "lg" = "md", className?: string) {
  const v = {
    primary: "bg-teal-600 text-white shadow-[var(--shadow-card)] hover:bg-teal-700 disabled:bg-ink-300",
    secondary: "bg-white text-ink-900 shadow-[var(--shadow-card)] ring-1 ring-inset ring-ink-200 hover:bg-paper hover:ring-ink-300 disabled:text-ink-400",
    ghost: "text-ink-700 hover:bg-ink-100",
    danger: "bg-white text-rust-700 ring-1 ring-rust-600/40 hover:bg-rust-50",
  }[variant];
  const s = { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-[0.9375rem]", lg: "h-12 px-6 text-base" }[size];
  return cx("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-[background-color,box-shadow,transform] active:translate-y-px disabled:cursor-not-allowed", v, s, className);
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" };

export function Button({ variant = "primary", size = "md", className, ...p }: BtnProps) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

/** `flush` leaves the padding to the content, for lists whose rows run edge to edge. */
export function Card({ children, className, flush, id }: { children: ReactNode; className?: string; flush?: boolean; id?: string }) {
  return <div id={id} className={cx("min-w-0 rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-card)]", !flush && "p-5 sm:p-6", className)}>{children}</div>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink-900">{children}</h2>
      {aside}
    </div>
  );
}

export function PageHeader({ title, sub, actions, trail }: { title: string; sub?: ReactNode; actions?: ReactNode; /** The pages above this one, for "you are here". */ trail?: { href: string; label: string }[] }) {
  return (
    <>
    {trail && (
      <nav aria-label="Breadcrumb" className="mb-3 text-sm print:hidden">
        <ol className="flex flex-wrap items-center gap-x-2">
          {trail.map((t) => (
            <li key={t.href} className="flex items-center gap-x-2">
              <Link href={t.href} className="inline-flex min-h-8 items-center font-medium text-ink-700 underline-offset-4 hover:underline">
                {t.label}
              </Link>
              <span aria-hidden="true" className="text-ink-400">/</span>
            </li>
          ))}
          <li aria-current="page" className="min-w-0 max-w-full truncate text-ink-600">
            {title}
          </li>
        </ol>
      </nav>
    )}
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-[1.75rem] leading-tight text-ink-900 sm:text-[2rem]">{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-ink-600">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
    </>
  );
}

/**
 * A badge always says exactly what was checked, when, from where, and what it
 * does not mean. Signal green (ok=true) is reserved for confirmed facts.
 */
export function ScopedBadge({ ok, title, detail, limit }: { ok: boolean | "warn"; title: string; detail: ReactNode; limit: ReactNode }) {
  const tone = ok === true ? "border-signal-600/30 bg-signal-50" : ok === "warn" ? "border-amber-600/30 bg-amber-50" : "border-line bg-paper";
  return (
    <div className={cx("rounded-lg border p-3", tone)} data-testid="scoped-badge">
      <div className="flex items-center gap-2 font-medium">
        {ok === true ? (
          <ShieldCheck size={18} className="text-signal-600" aria-hidden="true" />
        ) : (
          <ShieldAlert size={18} className={ok === "warn" ? "text-amber-600" : "text-ink-400"} aria-hidden="true" />
        )}
        {title}
      </div>
      <div className="mt-1 text-sm text-ink-700">{detail}</div>
      <div className="mt-1 text-xs text-ink-500">{limit}</div>
    </div>
  );
}

export function Notice({ kind = "info", children, title }: { kind?: "info" | "gated" | "warn"; children: ReactNode; title?: string }) {
  const map = {
    info: { cls: "border-line bg-paper text-ink-700", icon: <Info size={18} className="text-ink-500" /> },
    gated: { cls: "border-amber-600/30 bg-amber-50 text-amber-700", icon: <Lock size={18} /> },
    warn: { cls: "border-rust-600/30 bg-rust-50 text-rust-700", icon: <AlertTriangle size={18} /> },
  }[kind];
  return (
    <div role="note" className={cx("flex gap-3 rounded-lg border p-3 text-sm", map.cls)}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {map.icon}
      </span>
      <div>
        {title && <p className={cx("font-semibold", kind === "info" && "text-ink-900")}>{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  name,
  type = "text",
  defaultValue,
  errors,
  hint,
  autoComplete,
  required,
  as,
  rows,
  inputMode,
  id = `f-${name}`,
}: {
  label: string;
  name: string;
  /** Only where the same form is on a page twice. */
  id?: string;
  type?: string;
  defaultValue?: string | null;
  errors?: string[];
  hint?: string;
  autoComplete?: string;
  required?: boolean;
  as?: "textarea";
  rows?: number;
  inputMode?: "numeric" | "text" | "email";
}) {
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, errors?.length ? errId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid content-start gap-1.5 text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      {as === "textarea" ? (
        <textarea id={id} name={name} defaultValue={defaultValue ?? ""} rows={rows ?? 4} className="control" aria-invalid={errors?.length ? true : undefined} aria-describedby={describedBy} />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          defaultValue={defaultValue ?? undefined}
          autoComplete={autoComplete}
          required={required}
          inputMode={inputMode}
          className="control"
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
        />
      )}
      {hint && (
        <p id={hintId} className="text-xs font-normal text-ink-500">
          {hint}
        </p>
      )}
      {errors?.length ? (
        <p id={errId} className="text-sm font-normal text-rust-700">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

/** Options are plain words, or a stored key with the words to show for it. */
export function Select({ label, name, value, options, placeholder, errors, hint }: { label: string; name: string; value: string; options: readonly (string | { key: string; label: string })[]; placeholder?: string; errors?: string[]; hint?: string }) {
  const id = `f-${name}`;
  const describedBy = [hint ? `${id}-hint` : null, errors?.length ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid content-start gap-1.5 text-sm font-semibold">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={describedBy}
        className="control"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const { key, label } = typeof o === "string" ? { key: o, label: o } : o;
          return (
            <option key={key} value={key}>
              {label}
            </option>
          );
        })}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="text-xs font-normal text-ink-500">
          {hint}
        </p>
      )}
      {errors?.[0] && (
        <p id={`${id}-error`} className="font-normal text-rust-700">
          {errors[0]}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ ok, message }: { ok?: boolean; message?: string }) {
  if (!message) return null;
  return (
    <p role={ok ? "status" : "alert"} className={cx("rounded-lg px-3 py-2 text-sm", ok ? "bg-signal-50 text-signal-700" : "bg-rust-50 text-rust-700")}>
      {message}
    </p>
  );
}

export function PageSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div className="wrap py-10" aria-busy="true">
      <p className="sr-only">{label}…</p>
      <div className="h-8 w-64 animate-pulse rounded bg-ink-100" />
      <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-ink-100" />
      <div className="mt-8 h-40 animate-pulse rounded-[var(--radius-card)] bg-white" />
    </div>
  );
}
