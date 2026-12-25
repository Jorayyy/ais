import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { homePath } from "@/lib/auth/page-guard";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { absolute: "Admin sign in · AIS Admin" },
};

export default async function AdminLoginPage() {
  const session = await getSession();
  if (session) redirect(homePath(session.role));

  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-navy-950 px-4 py-14 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_45%_at_50%_0%,rgba(231,188,99,0.14),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[repeating-linear-gradient(0deg,rgba(253,248,238,0.03)_0,rgba(253,248,238,0.03)_1px,transparent_1px,transparent_88px)]"
      />

      <header className="flex w-full max-w-[460px] flex-col items-center text-center">
        <p className="text-[0.7rem] font-semibold tracking-[0.34em] text-brass-300 uppercase">Operations console</p>
        <div className="mt-3 w-full border-y-2 border-brass-400/80 px-2 py-4 sm:py-5">
          <h1 className="font-display text-[clamp(2.4rem,10.5vw,4.2rem)] leading-[0.95] font-black tracking-[-0.035em] text-cream-50">
            AIS ADMIN
          </h1>
        </div>
      </header>

      <LoginForm mode="admin" />

      <p className="mt-6 max-w-[360px] text-center text-[0.8125rem] leading-relaxed text-cream-100/70">
        Administrator access only. Staff sign in at the front desk portal.
      </p>
      <Link
        href="/login"
        className="mt-3 text-xs font-semibold text-brass-300 underline underline-offset-4 transition-colors duration-150 hover:text-brass-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-300"
      >
        Staff sign in
      </Link>
    </main>
  );
}
