import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/lib/auth/actions";
import { getSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/labels";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const isHousekeeping = session.role === "HOUSEKEEPING";
  const links = [
    ...(isHousekeeping
      ? []
      : [
          { href: "/dashboard", label: "Room board" },
          { href: "/reservations", label: "Reservations" },
        ]),
    { href: "/housekeeping", label: "Housekeeping" },
    ...(isHousekeeping ? [] : [{ href: "/shift", label: "Shift report" }]),
    ...(session.role === "ADMIN"
      ? [
          { href: "/settings", label: "Settings" },
          { href: "/audit", label: "Audit log" },
        ]
      : []),
    { href: "/account", label: "Account" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-cream-100 text-ink-900 [color-scheme:light]">
      <header className="border-b-2 border-brass-400/80 bg-navy-950 text-cream-50 print:hidden">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={isHousekeeping ? "/housekeeping" : "/dashboard"}
            className="font-display text-xl font-black tracking-[-0.02em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-300 sm:text-2xl"
          >
            AIS HOTEL
          </Link>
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
        <nav aria-label="Main" className="mx-auto w-full max-w-6xl overflow-x-auto px-2 pb-1 sm:px-4">
          <ul className="flex gap-1">
            {links.map((link) => (
              <li key={link.href} className="shrink-0">
                <Link
                  href={link.href}
                  className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap text-cream-100 transition-colors duration-150 hover:bg-cream-50/10 hover:text-cream-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brass-300"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:p-0">{children}</main>
    </div>
  );
}
