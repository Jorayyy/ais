"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions/common";
import { ErrorBox, FieldErrors, btnGhostClass, btnInfoClass, btnPrimaryClass } from "@/components/ui";

export type Action = (previous: FormState, formData: FormData) => Promise<FormState>;
export type ToastState = { message: string; seq: number };

export const panelClass = "rounded-2xl border border-dashed border-navy-900/20 bg-cream-50/70 p-4 sm:p-5";
const rowClass = "rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5";

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = (message: string) => setToast((current) => ({ message, seq: (current?.seq ?? 0) + 1 }));
  return { toast, showToast };
}

export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  return (
    <div
      key={toast.seq}
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 sm:justify-end sm:pr-6"
    >
      <p
        role="status"
        className="animate-[toast-pop_2.8s_ease-out_forwards] rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-cream-50 shadow-lg shadow-emerald-700/25 motion-reduce:animate-none"
      >
        {toast.message}
      </p>
    </div>
  );
}

export function AdminSectionHeader({ title, hint, count }: { title: string; hint: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-navy-900/10 pb-2">
      <div>
        <h2 className="font-display text-xl font-bold text-ink-900">{title}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-600">{hint}</p>
      </div>
      {typeof count === "number" ? (
        <span className="shrink-0 rounded-full border border-navy-900/20 px-2.5 py-0.5 text-xs font-semibold text-ink-600">
          {count}
        </span>
      ) : null}
    </div>
  );
}

export function EditorForm({
  action,
  submitLabel,
  onSaved,
  resetOnSuccess = false,
  onCancel,
  submitClassName = btnPrimaryClass,
  children,
  className = "flex flex-wrap items-end gap-3",
}: {
  action: Action;
  submitLabel: string;
  onSaved: () => void;
  resetOnSuccess?: boolean;
  onCancel?: () => void;
  submitClassName?: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef<FormState | null>(null);

  useEffect(() => {
    if (state.savedAt && handled.current !== state) {
      handled.current = state;
      if (resetOnSuccess) formRef.current?.reset();
      onSaved();
    }
  }, [state, onSaved, resetOnSuccess]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {state.formError ? (
        <div className="w-full">
          <ErrorBox>{state.formError}</ErrorBox>
        </div>
      ) : null}
      <FieldErrors errors={state.fieldErrors} />
      <button type="submit" disabled={pending} aria-busy={pending} className={submitClassName}>
        {pending ? "Saving…" : submitLabel}
      </button>
      {onCancel ? (
        <button type="button" onClick={onCancel} className={btnGhostClass}>
          Cancel
        </button>
      ) : null}
    </form>
  );
}

export function Row({
  summary,
  meta,
  editing,
  onEdit,
  editor,
}: {
  summary: ReactNode;
  meta: ReactNode;
  editing: boolean;
  onEdit: () => void;
  editor: ReactNode;
}) {
  return (
    <li className={rowClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">{summary}</div>
          <p className="mt-1 text-sm text-ink-600">{meta}</p>
        </div>
        {!editing ? (
          <button type="button" onClick={onEdit} className={`${btnInfoClass} px-3`}>
            Edit
          </button>
        ) : null}
      </div>
      {editing ? <div className="mt-3 border-t border-navy-900/10 pt-3">{editor}</div> : null}
    </li>
  );
}

export function ActivePill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${
        active ? "border-emerald-700/35 bg-emerald-50 text-emerald-700" : "border-ink-600/20 bg-cream-200/60 text-ink-600"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function ActiveCheck({ id, defaultChecked = true }: { id: string; defaultChecked?: boolean }) {
  return (
    <label htmlFor={id} className="flex h-11 items-center gap-2 text-sm font-semibold text-ink-900">
      <input id={id} type="checkbox" name="active" defaultChecked={defaultChecked} className="size-4 accent-navy-900" />
      Active
    </label>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="px-1 text-sm text-ink-600">{children}</p>;
}
