import type { ReactNode } from "react";

export const inputClass =
  "h-11 w-full rounded-lg border-[1.5px] border-navy-900/30 bg-cream-50 px-3 text-[0.95rem] text-ink-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-600/50 focus:border-brass-700 focus:ring-2 focus:ring-brass-400/40 disabled:opacity-60";

export const selectClass = `${inputClass} select-field pr-9`;

export const labelClass = "text-[0.8125rem] font-semibold text-ink-900";

const btnBase =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60";

export const btnBrassClass = `${btnBase} bg-brass-400 font-bold text-navy-950 hover:bg-brass-300 focus-visible:outline-brass-700`;

export const btnPrimaryClass = `${btnBase} bg-navy-900 font-bold text-cream-50 hover:bg-navy-800 focus-visible:outline-brass-700`;

export const btnSuccessClass = `${btnBase} bg-emerald-700 font-bold text-cream-50 hover:bg-emerald-800 focus-visible:outline-emerald-700`;

export const btnSuccessSoftClass = `${btnBase} border border-emerald-700/40 bg-emerald-50 font-semibold text-emerald-700 hover:bg-emerald-100 focus-visible:outline-emerald-700`;

export const btnInfoClass = `${btnBase} border border-ocean-700/40 bg-ocean-50 font-semibold text-ocean-700 hover:bg-ocean-100 focus-visible:outline-ocean-700`;

export const btnWarnClass = `${btnBase} border border-amber-700/40 bg-amber-50 font-semibold text-amber-700 hover:bg-amber-100 focus-visible:outline-amber-700`;

export const btnGhostClass = `${btnBase} border border-navy-900/30 font-semibold text-ink-900 hover:bg-navy-900/5 focus-visible:outline-brass-700`;

export const btnDangerClass = `${btnBase} border border-danger-700/45 bg-danger-700/10 font-semibold text-danger-700 hover:bg-danger-700/15 focus-visible:outline-danger-700`;

export const cardClass = "rounded-2xl border border-navy-900/10 bg-cream-50 p-4 text-ink-900 sm:p-5";

export const linkClass =
  "font-semibold text-brass-700 underline underline-offset-2 hover:text-brass-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-relaxed text-ink-600">{hint}</p> : null}
      {error ? (
        <p className="text-[0.8125rem] font-medium text-danger-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700"
    >
      {children}
    </p>
  );
}

export function SuccessBox({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700">
      {children}
    </p>
  );
}

export function FieldErrors({ errors }: { errors?: Record<string, string> }) {
  const entries = errors ? Object.entries(errors) : [];
  if (entries.length === 0) return null;
  return (
    <ul
      role="alert"
      className="w-full list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700"
    >
      {entries.map(([field, message]) => (
        <li key={field}>{message}</li>
      ))}
    </ul>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-ink-900 sm:text-[2.1rem]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[0.95rem] leading-relaxed text-ink-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-navy-900/20 bg-cream-50/60 px-4 py-8 text-center text-sm text-ink-600">
      {children}
    </div>
  );
}

const BADGE_TONES = {
  neutral: "border-navy-900/20 bg-cream-50 text-ink-600",
  emerald: "border-emerald-700/35 bg-emerald-50 text-emerald-700",
  ocean: "border-ocean-700/40 bg-ocean-100 text-ocean-700",
  amber: "border-amber-700/40 bg-amber-100 text-amber-700",
  danger: "border-danger-700/35 bg-danger-700/10 text-danger-700",
  plum: "border-plum-700/35 bg-plum-100 text-plum-700",
  sky: "border-sky-700/35 bg-sky-100 text-sky-700",
  terracotta: "border-terracotta-700/40 bg-terracotta-100 text-terracotta-700",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, BadgeTone> = {
  AVAILABLE: "emerald",
  OCCUPIED: "ocean",
  RESERVED: "amber",
  CLEANING: "sky",
  MAINTENANCE: "terracotta",
  FULFILLED: "emerald",
  CANCELLED: "danger",
  NO_SHOW: "plum",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "emerald"}>{label}</Badge>;
}

export function DataRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className="text-right font-semibold text-ink-900">{value}</span>
    </div>
  );
}
