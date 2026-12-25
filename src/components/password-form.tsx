"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction } from "@/lib/actions/account";
import type { FormState } from "@/lib/actions/common";
import { ErrorBox, Field, FieldErrors, SuccessBox, btnPrimaryClass, inputClass } from "./ui";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, {} as FormState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.savedAt) formRef.current?.reset();
  }, [state.savedAt]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Current password" htmlFor="current-password" className="w-full sm:w-56">
          <input
            id="current-password"
            name="currentPassword"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </Field>
        <Field label="New password" htmlFor="new-password" className="w-full sm:w-56">
          <input
            id="new-password"
            name="newPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            className={inputClass}
          />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm-password" className="w-full sm:w-56">
          <input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className={inputClass}
          />
        </Field>
      </div>
      {state.formError ? <ErrorBox>{state.formError}</ErrorBox> : null}
      <FieldErrors errors={state.fieldErrors} />
      {state.savedAt ? <SuccessBox>Password updated.</SuccessBox> : null}
      <div>
        <button type="submit" disabled={pending} aria-busy={pending} className={btnPrimaryClass}>
          {pending ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}
