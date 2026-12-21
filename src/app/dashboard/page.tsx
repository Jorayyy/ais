import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { getSession, type SessionRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Front desk",
};

const ROLE_LABELS: Record<SessionRole, string> = {
  ADMIN: "Administrator",
  FRONT_DESK: "Front desk",
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-dvh flex-col bg-cream-100 text-ink-900 [color-scheme:light]">
      <header className="border-b-2 border-brass-400/80 bg-navy-950 text-cream-50">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <p className="font-display text-xl font-black tracking-[-0.02em] sm:text-2xl">AIS HOTEL</p>
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-semibold">{session.name}</p>
              <p className="text-xs text-brass-300">{ROLE_LABELS[session.role]}</p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className="h-11 rounded-lg border border-cream-50/30 px-4 text-sm font-semibold text-cream-50 transition-colors duration-150 hover:bg-cream-50/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-300"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-ink-900">Front desk</h1>
        <p className="mt-2 max-w-prose text-[0.95rem] leading-relaxed text-ink-600">
          You are signed in as {session.name} ({session.email}), {ROLE_LABELS[session.role]}. The live room
          board, bookings, and folio arrive in the next build phase.
        </p>
      </main>
    </div>
  );
}
