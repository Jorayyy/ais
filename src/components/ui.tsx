import type { ReactNode } from "react";

export const inputClass =
  "h-11 w-full rounded-lg border-[1.5px] border-navy-900/30 bg-cream-50 px-3 text-[0.95rem] text-ink-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-600/50 focus:border-brass-700 focus:ring-2 focus:ring-brass-400/40 disabled:opacity-60";

export const selectClass = `${inputClass} select-field pr-9`;

export const labelClass = "text-[0.8125rem] font-semibold text-ink-900";

export const btnBrassClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brass-400 px-4 text-sm font-bold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700 disabled:opacity-60";

export const btnPrimaryClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-bold text-cream-50 transition-colors duration-150 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700 disabled:opacity-60";

export const btnGhostClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-navy-900/30 px-4 text-sm font-semibold text-ink-900 transition-colors duration-150 hover:bg-navy-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700 disabled:opacity-60";

export const btnDangerClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-danger-700/40 px-4 text-sm font-semibold text-danger-700 transition-colors duration-150 hover:bg-danger-700/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-700 disabled:opacity-60";

export const cardClass = "rounded-2xl border border-navy-900/10 bg-cream-50 text-ink-900";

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
    <p className="rounded-xl border border-brass-700/30 bg-brass-200/40 px-3.5 py-2.5 text-sm font-medium text-brass-700">
      {children}
    </p>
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

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: "border-navy-900/20 bg-cream-50 text-ink-900",
  OCCUPIED: "border-navy-900 bg-navy-900 text-cream-50",
  RESERVED: "border-brass-700/40 bg-brass-300 text-navy-950",
  CLEANING: "border-brass-700/40 bg-cream-200 text-brass-700",
  MAINTENANCE: "border-danger-700/30 bg-danger-700/10 text-danger-700",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${STATUS_STYLES[status] ?? STATUS_STYLES.AVAILABLE}`}
    >
      {label}
    </span>
  );
}

export function DataRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <span className="text-ink-600">{label}</span>
      <span className="text-right font-semibold text-ink-900">{value}</span>
    </div>
  );
}
