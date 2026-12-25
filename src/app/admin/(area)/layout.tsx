import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { adminLogoutAction } from "@/lib/auth/actions";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { ROLE_LABELS } from "@/lib/labels";

export const metadata: Metadata = {
  title: { default: "AIS Admin", template: "%s · AIS Admin" },
  description: "Administration console for AIS Hotel.",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdminUser();

  return (
    <div className="flex min-h-svh bg-cream-100 text-ink-900 [color-scheme:light]">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r-2 border-brass-400/70 bg-navy-950 text-cream-50 lg:flex print:hidden">
        <Link
          href="/admin"
          className="flex flex-col gap-0.5 border-b border-cream-50/10 px-6 py-5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brass-300"
        >
          <span className="font-display text-2xl leading-none font-black tracking-[-0.02em]">
            AIS <span className="text-brass-300">ADMIN</span>
          </span>
          <span className="text-xs font-semibold tracking-[0.24em] text-cream-100/70 uppercase">
            Operations console
          </span>
        </Link>
        <AdminNav variant="side" />
        <div className="border-t border-cream-50/10 px-4 py-4">
          <div className="mb-3 px-1 leading-tight">
            <p className="truncate text-sm font-semibold text-cream-50">{session.name}</p>
            <p className="truncate text-xs text-brass-300">
              {ROLE_LABELS[session.role]} · {session.email}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Link
              href="/admin/account"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-cream-50/25 px-3 text-sm font-semibold whitespace-nowrap text-cream-50 transition-colors duration-150 hover:bg-cream-50/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-300"
            >
              Account
            </Link>
            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="h-10 w-full rounded-lg bg-brass-400 px-3 text-sm font-bold whitespace-nowrap text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-300"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b-2 border-brass-400/80 bg-navy-950 text-cream-50 lg:hidden print:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Link
              href="/admin"
              className="font-display text-xl leading-none font-black tracking-[-0.02em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-300"
            >
              AIS <span className="text-brass-300">ADMIN</span>
            </Link>
            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="h-11 rounded-lg border border-cream-50/30 px-4 text-sm font-semibold whitespace-nowrap text-cream-50 transition-colors duration-150 hover:bg-cream-50/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-300"
              >
                Sign out
              </button>
            </form>
          </div>
          <div className="px-2 pb-1">
            <AdminNav variant="top" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
