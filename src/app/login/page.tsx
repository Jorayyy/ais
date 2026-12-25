import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { homePath } from "@/lib/auth/page-guard";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(homePath(session.role));

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-navy-950 px-4 py-14 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(75%_48%_at_50%_0%,rgba(231,188,99,0.17),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[repeating-linear-gradient(90deg,rgba(253,248,238,0.035)_0,rgba(253,248,238,0.035)_1px,transparent_1px,transparent_96px)]"
      />

      <header className="flex w-full max-w-[460px] flex-col items-center text-center">
        <div className="w-full border-y-2 border-brass-400/80 px-2 py-4 sm:py-5">
          <h1 className="font-display text-[clamp(2.6rem,11.5vw,4.6rem)] leading-[0.95] font-black tracking-[-0.035em] text-cream-50">
            AIS HOTEL
          </h1>
        </div>
        <p className="mt-4 flex w-full items-center gap-3 text-[0.7rem] font-semibold tracking-[0.32em] text-brass-300 uppercase">
          <span aria-hidden="true" className="h-px flex-1 bg-brass-400/40" />
          Front desk
          <span aria-hidden="true" className="h-px flex-1 bg-brass-400/40" />
        </p>
      </header>

      <LoginForm />

      <p className="mt-6 max-w-[360px] text-center text-[0.8125rem] leading-relaxed text-cream-100/70">
        Staff access only. Forgot your password? Ask the hotel admin to reset it.
      </p>
      <Link
        href="/admin/login"
        className="mt-3 text-xs font-semibold text-brass-300 underline underline-offset-4 transition-colors duration-150 hover:text-brass-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-300"
      >
        Administrator sign in
      </Link>
    </main>
  );
}
