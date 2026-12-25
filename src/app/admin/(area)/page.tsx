import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { getAdminOverview } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { ROOM_STATUS_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Overview" };

const STATUS_BAR: Record<string, string> = {
  AVAILABLE: "bg-emerald-600",
  OCCUPIED: "bg-ocean-600",
  RESERVED: "bg-amber-600",
  CLEANING: "bg-sky-600",
  MAINTENANCE: "bg-terracotta-600",
};

const QUICK_LINKS = [
  { href: "/admin/reports", label: "Reports & analytics", hint: "Revenue, occupancy, and collections" },
  { href: "/admin/rooms", label: "Rooms & room types", hint: "Room setup and capacity fees" },
  { href: "/admin/rates", label: "Rate plans", hint: "Prices per room type" },
  { href: "/admin/staff", label: "Staff accounts", hint: "Roles, access, and passwords" },
  { href: "/admin/shifts", label: "Shift history", hint: "Cashier totals and variance" },
  { href: "/admin/guests", label: "Guest directory", hint: "Contact details and stay history" },
];

export default async function AdminOverviewPage() {
  await requireAdminUser();
  const data = await getAdminOverview();
  const { stats, statusCounts, now } = data;

  const tiles = [
    { label: "In house", value: stats.inHouse, hint: `${stats.total} active room${stats.total === 1 ? "" : "s"}` },
    { label: "Arrivals today", value: stats.arrivals, hint: "Reservations due in" },
    {
      label: "Revenue today",
      value: formatCentavos(data.revenueTodayCentavos),
      hint: `${data.paymentsToday} payment${data.paymentsToday === 1 ? "" : "s"}`,
    },
    {
      label: "Open balance",
      value: formatCentavos(stats.balance),
      hint: "Unsettled in-house folios",
      tone: stats.balance > 0 ? "text-danger-700" : undefined,
    },
    { label: "Due out today", value: data.dueOutToday, hint: "Still checked in" },
    { label: "Ready rooms", value: stats.available, hint: "Available now" },
    { label: "Open tasks", value: data.openTasks, hint: "Housekeeping & maintenance" },
    { label: "Active staff", value: data.activeStaff, hint: `${data.activePlans} rate plans · ${data.activeProducts} products` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Overview"
        description={`AIS Hotel at a glance as of ${formatPhtDateTime(now)}. Manila time.`}
      />

      <section aria-label="Today at a glance" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3.5">
            <p className="text-[0.7rem] font-semibold tracking-[0.06em] text-ink-600 uppercase">{tile.label}</p>
            <p className={`mt-1.5 font-display text-2xl leading-none font-bold ${tile.tone ?? "text-ink-900"}`}>
              {tile.value}
            </p>
            <p className="mt-1.5 text-xs text-ink-600">{tile.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 border-b border-navy-900/10 pb-2">
            <h2 className="font-display text-xl font-bold text-ink-900">Room status</h2>
            <Link href="/admin/rooms" className="text-xs font-semibold text-brass-700 underline underline-offset-2">
              Manage rooms
            </Link>
          </div>
          <div className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            {stats.total === 0 ? (
              <p className="text-sm text-ink-600">No active rooms yet. Add room types and rooms to get started.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {Object.entries(ROOM_STATUS_LABELS).map(([status, label]) => {
                  const count = statusCounts[status] ?? 0;
                  const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                  return (
                    <li key={status}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold text-ink-900">{label}</span>
                        <span className="text-ink-600">
                          {count} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-navy-900/10">
                        <span
                          className={`block h-full rounded-full ${STATUS_BAR[status] ?? "bg-navy-900/30"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 border-b border-navy-900/10 pb-2">
            <h2 className="font-display text-xl font-bold text-ink-900">Recent activity</h2>
            <Link href="/admin/audit" className="text-xs font-semibold text-brass-700 underline underline-offset-2">
              View audit log
            </Link>
          </div>
          <div className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            {data.recentLogs.length === 0 ? (
              <p className="text-sm text-ink-600">No staff activity recorded yet.</p>
            ) : (
              <ul className="divide-y divide-navy-900/10">
                {data.recentLogs.map((log) => (
                  <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm text-ink-900">{log.summary}</p>
                    <p className="mt-0.5 text-xs text-ink-600">
                      {log.user?.name ?? "System"} · {formatPhtDateTime(log.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">Jump to</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3.5 transition-colors duration-150 hover:border-brass-500/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700"
            >
              <span>
                <span className="block text-sm font-bold text-ink-900">{link.label}</span>
                <span className="mt-0.5 block text-xs text-ink-600">{link.hint}</span>
              </span>
              <span
                aria-hidden="true"
                className="text-brass-700 transition-transform duration-150 group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
