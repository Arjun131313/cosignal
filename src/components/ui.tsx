import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AlertTriangle, Info, Lock, ShieldAlert, ShieldCheck } from "lucide-react";

export function cx(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(" ");
}

export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  // Two overlapping rings (two parties) meeting at a shared check mark.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="12" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <circle cx="20" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.6" opacity="0.55" />
      <path d="M12.6 16.2l2.4 2.4 4.6-5" fill="none" stroke="var(--color-signal-600)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(variant: Variant = "primary", size: "sm" | "md" = "md", className?: string) {
  const v = {
    primary: "bg-ink-900 text-white hover:bg-ink-800 disabled:bg-ink-300",
    secondary: "bg-white text-ink-900 ring-1 ring-ink-200 hover:ring-ink-400 disabled:text-ink-400",
    ghost: "text-ink-700 hover:bg-ink-100",
    danger: "bg-white text-rust-700 ring-1 ring-rust-600/40 hover:bg-rust-50",
  }[variant];
  const s = size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm";
  return cx("inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed", v, s, className);
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" };

export function Button({ variant = "primary", size = "md", className, ...p }: BtnProps) {
  return <button className={buttonClass(variant, size, className)} {...p} />;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[0_1px_0_rgba(14,26,43,0.04)]", className)}>{children}</div>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-ink-500">{children}</h2>
      {aside}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl text-ink-900">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-ink-500">{sub}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

/**
 * A badge always says exactly what was checked, when, from where, and what it
 * does not mean. Signal green (ok=true) is reserved for confirmed facts.
 */
export function ScopedBadge({ ok, title, detail, limit }: { ok: boolean | "warn"; title: string; detail: ReactNode; limit: ReactNode }) {
  const tone = ok === true ? "border-signal-600/30 bg-signal-50" : ok === "warn" ? "border-amber-600/30 bg-amber-50" : "border-line bg-paper";
  return (
    <div className={cx("rounded-xl border p-3", tone)} data-testid="scoped-badge">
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
    info: { cls: "border-sky-700/20 bg-sky-50 text-sky-700", icon: <Info size={18} /> },
    gated: { cls: "border-amber-600/30 bg-amber-50 text-amber-700", icon: <Lock size={18} /> },
    warn: { cls: "border-rust-600/30 bg-rust-50 text-rust-700", icon: <AlertTriangle size={18} /> },
  }[kind];
  return (
    <div role="note" className={cx("flex gap-3 rounded-xl border p-3 text-sm", map.cls)}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {map.icon}
      </span>
      <div>
        {title && <p className="font-semibold">{title}</p>}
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
}: {
  label: string;
  name: string;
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
  const id = `f-${name}`;
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, errors?.length ? errId : null].filter(Boolean).join(" ") || undefined;
  const cls = cx("rounded-lg border px-3 py-2 font-normal", errors?.length ? "border-rust-600" : "border-ink-200");
  return (
    <div className="grid gap-1 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p id={hintId} className="text-xs font-normal text-ink-500">
          {hint}
        </p>
      )}
      {as === "textarea" ? (
        <textarea id={id} name={name} defaultValue={defaultValue ?? ""} rows={rows ?? 4} className={cls} aria-invalid={errors?.length ? true : undefined} aria-describedby={describedBy} />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          defaultValue={defaultValue ?? undefined}
          autoComplete={autoComplete}
          required={required}
          inputMode={inputMode}
          className={cls}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={describedBy}
        />
      )}
      {errors?.length ? (
        <p id={errId} className="text-sm font-normal text-rust-700">
          {errors[0]}
        </p>
      ) : null}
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
    <div className="mx-auto w-full max-w-4xl px-6 py-10" aria-busy="true">
      <p className="sr-only">{label}…</p>
      <div className="h-8 w-64 animate-pulse rounded bg-ink-100" />
      <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-ink-100" />
      <div className="mt-8 h-40 animate-pulse rounded-[var(--radius-card)] bg-white" />
    </div>
  );
}
