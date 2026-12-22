"use client";

import { useActionState, type ReactNode } from "react";
import type { FormAction, FormState } from "@/lib/actions/common";
import { btnPrimaryClass } from "./ui";

export function InlineForm({
  action,
  children,
  submitLabel = "Save",
  confirm,
  className = "",
  buttonClassName = btnPrimaryClass,
}: {
  action: FormAction;
  children?: ReactNode;
  submitLabel?: string;
  confirm?: string;
  className?: string;
  buttonClassName?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const fieldErrors = state.fieldErrors ? Object.entries(state.fieldErrors) : [];

  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {children}
      {state.formError ? (
        <p
          role="alert"
          className="col-span-full w-full rounded-xl border border-danger-700/25 bg-danger-700/8 px-3 py-2 text-sm font-medium text-danger-700"
        >
          {state.formError}
        </p>
      ) : null}
      {fieldErrors.length > 0 ? (
        <ul
          role="alert"
          className="col-span-full w-full list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3 py-2 text-sm font-medium text-danger-700"
        >
          {fieldErrors.map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={pending} aria-busy={pending} className={buttonClassName}>
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
