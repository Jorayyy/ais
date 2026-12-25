"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { adminLoginAction, loginAction } from "@/lib/auth/actions";
import type { LoginState } from "@/lib/auth/login-schema";

const initialState: LoginState = {};

export function LoginForm({ mode = "staff" }: { mode?: "staff" | "admin" }) {
  const isAdmin = mode === "admin";
  const [state, formAction, isPending] = useActionState(isAdmin ? adminLoginAction : loginAction, initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.fieldErrors?.email) {
      emailRef.current?.focus();
    } else if (state.fieldErrors?.password) {
      passwordRef.current?.focus();
    } else if (state.formError) {
      alertRef.current?.focus();
    }
  }, [state]);

  const emailError = state.fieldErrors?.email;
  const passwordError = state.fieldErrors?.password;

  return (
    <section className="relative mt-11 w-full max-w-[400px]">
      <div className="relative rounded-[26px] bg-cream-100 px-6 pt-10 pb-7 shadow-[0_36px_60px_-24px_rgba(7,20,38,0.7),0_6px_18px_-6px_rgba(7,20,38,0.45)] ring-1 ring-navy-950/10 [color-scheme:light] sm:px-8">
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-brass-400 bg-navy-950 shadow-[inset_0_2px_5px_rgba(7,20,38,0.85),0_1px_0_rgba(253,248,238,0.2)]"
        />

        <h2 className="font-display text-[1.75rem] leading-tight font-bold tracking-[-0.02em] text-ink-900">
          {isAdmin ? "Admin sign-in" : "Welcome back"}
        </h2>
        <p className="mt-1.5 text-[0.9rem] leading-relaxed text-ink-600">
          {isAdmin
            ? "Sign in with an administrator account to open the console."
            : "Sign in with your staff account to open the desk."}
        </p>

        <form action={formAction} noValidate className="mt-6 flex flex-col gap-5">
          {state.formError ? (
            <p
              ref={alertRef}
              tabIndex={-1}
              role="alert"
              className="rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700 outline-none focus-visible:border-danger-700"
            >
              {state.formError}
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-[0.8125rem] font-semibold text-ink-900">
              Email
            </label>
            <input
              ref={emailRef}
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "email-error" : undefined}
              placeholder="you@aishotel.ph"
              className="h-12 w-full rounded-[10px] border-[1.5px] border-navy-900/35 bg-cream-50 px-3.5 text-[0.95rem] text-ink-900 transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-ink-600/60 focus:border-brass-700 focus:ring-2 focus:ring-brass-400/45 aria-[invalid=true]:border-danger-700"
            />
            {emailError ? (
              <p id="email-error" className="text-[0.8125rem] font-medium text-danger-700">
                {emailError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-[0.8125rem] font-semibold text-ink-900">
              Password
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? "password-error" : undefined}
                className="h-12 w-full rounded-[10px] border-[1.5px] border-navy-900/35 bg-cream-50 pr-12 pl-3.5 text-[0.95rem] text-ink-900 transition-[border-color,box-shadow] duration-150 outline-none focus:border-brass-700 focus:ring-2 focus:ring-brass-400/45 aria-[invalid=true]:border-danger-700"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-ink-600 transition-colors duration-150 hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brass-700"
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            {passwordError ? (
              <p id="password-error" className="text-[0.8125rem] font-medium text-danger-700">
                {passwordError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="mt-1 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brass-400 text-[0.95rem] font-bold tracking-[0.01em] whitespace-nowrap text-navy-950 transition-[background-color,transform] duration-150 hover:bg-brass-300 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700 disabled:opacity-75"
          >
            {isPending ? "Signing in…" : isAdmin ? "Open admin console" : "Sign in"}
          </button>
        </form>
      </div>
    </section>
  );
}
