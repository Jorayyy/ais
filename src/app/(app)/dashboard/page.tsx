import type { Metadata } from "next";
import Link from "next/link";
import {
  PageHeader,
  StatusPill,
  btnGhostClass,
  btnSuccessClass,
} from "@/components/ui";
import { requireDeskUser } from "@/lib/auth/page-guard";
import { getBoardData } from "@/lib/frontdesk";
import { ROOM_STATUS_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime, formatPhtTime } from "@/lib/time";

export const metadata: Metadata = { title: "Room board" };

const STATUS_ACCENT: Record<string, string> = {
  AVAILABLE: "bg-emerald-600",
  OCCUPIED: "bg-ocean-600",
  RESERVED: "bg-amber-600",
  CLEANING: "bg-sky-600",
  MAINTENANCE: "bg-terracotta-600",
};

const tileActionBase =
  "mt-auto inline-flex h-9 w-full items-center justify-center rounded-lg px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2";
const tilePrimary = `${tileActionBase} bg-navy-900 text-cream-50 hover:bg-navy-800 focus-visible:outline-brass-700`;
const tileSuccessSoft = `${tileActionBase} border border-emerald-700/40 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 focus-visible:outline-emerald-700`;
const tileGhost = `${tileActionBase} border border-navy-900/30 text-ink-900 hover:bg-navy-900/5 focus-visible:outline-brass-700`;

export default async function DashboardPage() {
  const session = await requireDeskUser();

  const data = await getBoardData();
  const { floors, stayByRoom, arrivalByRoom, taskByRoom, overdue, stats, now } = data;

  if (stats.total === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Room board" description="Live room status, today's arrivals, and open balances." />
        <div className="rounded-2xl border border-dashed border-navy-900/20 bg-cream-50/60 px-4 py-10 text-center">
          <p className="font-display text-xl font-bold text-ink-900">No rooms yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-600">
            {session.role === "ADMIN" ? (
              <>
                Add room types, rooms, and rate plans in{" "}
                <Link href="/settings" className="font-semibold text-brass-700 underline underline-offset-2">
                  Settings
                </Link>{" "}
                to open the desk.
              </>
            ) : (
              "Ask the administrator to add room types, rooms, and rate plans in Settings."
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Room board"
        description={`Live status as of ${formatPhtDateTime(now)}. Manila time.`}
        actions={
          <>
            <Link href="/reservations/new" className={btnGhostClass}>
              New reservation
            </Link>
            <Link href="/check-in" className={btnSuccessClass}>
              Walk-in check-in
            </Link>
          </>
        }
      />

      <section aria-label="Today at a glance" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "In house", value: stats.inHouse, tone: "bg-ocean-600" },
          { label: "Arrivals today", value: stats.arrivals, tone: "bg-amber-600" },
          { label: "Ready rooms", value: stats.available, tone: "bg-emerald-600" },
          { label: "Cleaning", value: stats.cleaning, tone: "bg-sky-600" },
          {
            label: "Open balance",
            value: formatCentavos(stats.balance),
            tone: stats.balance > 0 ? "bg-danger-700" : "bg-navy-900/30",
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-navy-900/10 bg-cream-50 px-4 py-3">
            <p className="flex items-center gap-2 text-[0.7rem] font-semibold tracking-[0.06em] text-ink-600 uppercase">
              <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${item.tone}`} />
              {item.label}
            </p>
            <p className="mt-1.5 font-display text-2xl leading-none font-bold text-ink-900">{item.value}</p>
          </div>
        ))}
      </section>

      {overdue.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border border-danger-700/25 bg-danger-700/8">
          <div className="flex items-center justify-between gap-3 border-b border-danger-700/15 px-4 py-3 sm:px-5">
            <h2 className="font-display text-lg font-bold text-danger-700">Past check-out time</h2>
            <span className="rounded-full bg-danger-700 px-2 py-0.5 text-xs font-bold text-cream-50">
              {overdue.length}
            </span>
          </div>
          <ul className="divide-y divide-danger-700/10">
            {overdue.map((stay) => {
              const minutes = Math.max(0, Math.floor((now.getTime() - stay.expectedCheckOutAt.getTime()) / 60_000));
              return (
                <li
                  key={stay.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm sm:px-5"
                >
                  <span className="font-semibold text-ink-900">
                    Room {stay.room.number} · {stay.guest.fullName}
                    <span className="font-normal text-ink-600">
                      {" "}
                      · due {formatPhtDateTime(stay.expectedCheckOutAt)} · {minutes} min over
                    </span>
                  </span>
                  <Link
                    href={`/stays/${stay.id}`}
                    className="text-xs font-semibold text-danger-700 underline underline-offset-2"
                  >
                    Open folio
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {floors.map(([floor, rooms]) => {
        const readyCount = rooms.filter((room) => room.status === "AVAILABLE").length;
        return (
          <section key={floor} aria-label={`Floor ${floor}`} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 border-b border-navy-900/10 pb-1.5">
              <h2 className="font-display text-xl font-bold text-ink-900">Floor {floor}</h2>
              <p className="text-xs font-medium text-ink-600">
                {rooms.length} {rooms.length === 1 ? "room" : "rooms"} · {readyCount} ready
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {rooms.map((room) => {
                const stay = stayByRoom.get(room.id);
                const arrivals = arrivalByRoom.get(room.id) ?? [];
                const tasks = taskByRoom.get(room.id) ?? [];
                const balance = stay
                  ? Math.max(0, balanceDue(summarizeFolio(stay.folioItems).totalCentavos, stay.payments))
                  : 0;
                const accent = STATUS_ACCENT[room.status] ?? "bg-navy-900/20";
                const isOverdue = stay ? stay.expectedCheckOutAt.getTime() < now.getTime() : false;
                return (
                  <article
                    key={room.id}
                    className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-navy-900/10 bg-cream-50 p-4 pt-5 transition-colors duration-150 hover:border-navy-900/20"
                  >
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${accent}`} />

                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-display text-xl leading-none font-bold tracking-[-0.01em] text-ink-900">
                          Room {room.number}
                        </p>
                        <p className="mt-1 text-xs text-ink-600">
                          {room.roomType.name} · up to {room.roomType.capacity}{" "}
                          {room.roomType.capacity === 1 ? "guest" : "guests"}
                        </p>
                      </div>
                      <StatusPill status={room.status} label={ROOM_STATUS_LABELS[room.status]} />
                    </div>

                    {stay ? (
                      <div className="flex flex-col gap-1.5 text-sm">
                        <p className="truncate font-semibold text-ink-900">{stay.guest.fullName}</p>
                        <p className={isOverdue ? "text-xs font-semibold text-danger-700" : "text-xs text-ink-600"}>
                          {isOverdue ? "Overdue — was due " : "Due out "}
                          {formatPhtDateTime(stay.expectedCheckOutAt)}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-navy-900/10 bg-cream-100/60 px-2.5 py-1.5">
                          <span className="text-xs font-medium text-ink-600">Balance</span>
                          {balance > 0 ? (
                            <span className="text-sm font-bold text-danger-700">{formatCentavos(balance)}</span>
                          ) : (
                            <span className="text-xs font-bold text-emerald-700">Fully paid</span>
                          )}
                        </div>
                      </div>
                    ) : room.status === "AVAILABLE" ? (
                      <div className="flex flex-col gap-1 text-sm">
                        <p className="text-xs text-ink-600">Ready for a walk-in.</p>
                        {arrivals.map((arrival) => (
                          <p key={arrival.id} className="text-xs text-ink-600">
                            Expected: <span className="font-semibold text-ink-900">{arrival.guest.fullName}</span> at{" "}
                            {formatPhtTime(arrival.plannedCheckInAt)}
                          </p>
                        ))}
                      </div>
                    ) : arrivals.length > 0 ? (
                      <div className="flex flex-col gap-1 text-sm">
                        {arrivals.map((arrival) => (
                          <p key={arrival.id} className="text-xs text-ink-600">
                            Arriving today:{" "}
                            <span className="font-semibold text-ink-900">{arrival.guest.fullName}</span> ·{" "}
                            {arrival.ratePlan.name} · {formatPhtTime(arrival.plannedCheckInAt)}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-600">
                        {room.status === "CLEANING"
                          ? "Being turned over for the next guest."
                          : room.status === "MAINTENANCE"
                            ? "Out of service for maintenance."
                            : "No guest currently in this room."}
                      </p>
                    )}

                    {tasks.length > 0 ? (
                      <div className="border-t border-navy-900/10 pt-2 text-xs leading-relaxed text-ink-600">
                        {tasks.map((task) => (
                          <p key={task.id}>
                            <span className="font-semibold text-ink-900">
                              {task.type === "MAINTENANCE" ? "Maintenance" : "Housekeeping"}:
                            </span>{" "}
                            {task.description}
                          </p>
                        ))}
                        <Link
                          href="/housekeeping"
                          className="mt-1 inline-block font-semibold text-brass-700 underline underline-offset-2"
                        >
                          Open housekeeping
                        </Link>
                      </div>
                    ) : null}

                    {room.notes ? (
                      <p className="border-t border-navy-900/10 pt-2 text-xs text-ink-600">Note: {room.notes}</p>
                    ) : null}

                    {stay ? (
                      <Link href={`/stays/${stay.id}`} className={tilePrimary}>
                        Open folio
                      </Link>
                    ) : room.status === "AVAILABLE" ? (
                      <Link href={`/check-in?room=${room.id}`} className={tileSuccessSoft}>
                        Check in
                      </Link>
                    ) : arrivals.length > 0 ? (
                      <Link href="/reservations" className={tileGhost}>
                        Review reservations
                      </Link>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
