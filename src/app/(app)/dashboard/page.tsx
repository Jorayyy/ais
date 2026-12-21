import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader, StatusPill, btnBrassClass, btnGhostClass } from "@/components/ui";
import { getSession } from "@/lib/auth/session";
import { getBoardData } from "@/lib/frontdesk";
import { ROOM_STATUS_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime, formatPhtTime } from "@/lib/time";

export const metadata: Metadata = { title: "Room board" };

const STATUS_ACCENT: Record<string, string> = {
  AVAILABLE: "border-t-brass-400",
  OCCUPIED: "border-t-navy-900",
  RESERVED: "border-t-brass-500",
  CLEANING: "border-t-cream-200",
  MAINTENANCE: "border-t-danger-700",
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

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
            <Link href="/check-in" className={btnBrassClass}>
              Walk-in check-in
            </Link>
          </>
        }
      />

      <section aria-label="Today at a glance" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "In house", value: stats.inHouse },
          { label: "Arrivals today", value: stats.arrivals },
          { label: "Ready rooms", value: stats.available },
          { label: "Cleaning", value: stats.cleaning },
          { label: "Open balance", value: formatCentavos(stats.balance) },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
            <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">{item.label}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink-900">{item.value}</p>
          </div>
        ))}
      </section>

      {overdue.length > 0 ? (
        <section className="rounded-2xl border border-danger-700/30 bg-danger-700/8 p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-danger-700">Past check-out time</h2>
          <ul className="mt-2 divide-y divide-danger-700/15">
            {overdue.map((stay) => {
              const minutes = Math.max(0, Math.floor((now.getTime() - stay.expectedCheckOutAt.getTime()) / 60_000));
              return (
                <li key={stay.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="font-semibold text-ink-900">
                    Room {stay.room.number} · {stay.guest.fullName}
                    <span className="font-normal text-ink-600">
                      {" "}
                      · due {formatPhtDateTime(stay.expectedCheckOutAt)} · {minutes} min over
                    </span>
                  </span>
                  <Link
                    href={`/stays/${stay.id}`}
                    className="font-semibold text-danger-700 underline underline-offset-2"
                  >
                    Open folio
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {floors.map(([floor, rooms]) => (
        <section key={floor} aria-label={`Floor ${floor}`} className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-ink-900">Floor {floor}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rooms.map((room) => {
              const stay = stayByRoom.get(room.id);
              const arrivals = arrivalByRoom.get(room.id) ?? [];
              const tasks = taskByRoom.get(room.id) ?? [];
              const balance = stay
                ? Math.max(0, balanceDue(summarizeFolio(stay.folioItems).totalCentavos, stay.payments))
                : 0;
              const accent = STATUS_ACCENT[room.status] ?? "border-t-navy-900/20";
              const isOverdue = stay ? stay.expectedCheckOutAt.getTime() < now.getTime() : false;
              return (
                <article
                  key={room.id}
                  className={`flex flex-col gap-2 rounded-2xl border border-t-4 border-navy-900/10 bg-cream-50 p-4 ${accent}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-2xl leading-none font-bold text-ink-900">Room {room.number}</p>
                      <p className="mt-1 text-xs text-ink-600">
                        {room.roomType.name} · up to {room.roomType.capacity}
                        {room.roomType.capacity === 1 ? " guest" : " guests"}
                      </p>
                    </div>
                    <StatusPill status={room.status} label={ROOM_STATUS_LABELS[room.status]} />
                  </div>

                  {stay ? (
                    <div className="mt-1 flex flex-col gap-1 text-sm">
                      <p className="font-semibold text-ink-900">{stay.guest.fullName}</p>
                      <p className={isOverdue ? "font-semibold text-danger-700" : "text-ink-600"}>
                        {isOverdue ? "Was due " : "Due out "}
                        {formatPhtDateTime(stay.expectedCheckOutAt)}
                      </p>
                      {balance > 0 ? (
                        <p className="text-ink-600">
                          Balance <span className="font-semibold text-ink-900">{formatCentavos(balance)}</span>
                        </p>
                      ) : (
                        <p className="text-ink-600">Fully paid</p>
                      )}
                      <Link
                        href={`/stays/${stay.id}`}
                        className="mt-2 inline-flex h-11 items-center justify-center rounded-lg bg-navy-900 px-3 text-sm font-bold text-cream-50 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700"
                      >
                        Open folio
                      </Link>
                    </div>
                  ) : room.status === "AVAILABLE" ? (
                    <div className="mt-1 flex flex-col gap-1 text-sm">
                      <p className="text-ink-600">Ready for a walk-in.</p>
                      {arrivals.map((arrival) => (
                        <p key={arrival.id} className="text-ink-600">
                          Expected: <span className="font-semibold text-ink-900">{arrival.guest.fullName}</span> at{" "}
                          {formatPhtTime(arrival.plannedCheckInAt)}
                        </p>
                      ))}
                      <Link
                        href={`/check-in?room=${room.id}`}
                        className="mt-2 inline-flex h-11 items-center justify-center rounded-lg border border-navy-900/30 px-3 text-sm font-semibold text-ink-900 hover:bg-navy-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700"
                      >
                        Check in
                      </Link>
                    </div>
                  ) : arrivals.length > 0 ? (
                    <div className="mt-1 flex flex-col gap-1 text-sm">
                      {arrivals.map((arrival) => (
                        <p key={arrival.id} className="text-ink-600">
                          Arriving today: <span className="font-semibold text-ink-900">{arrival.guest.fullName}</span> ·{" "}
                          {arrival.ratePlan.name} · {formatPhtTime(arrival.plannedCheckInAt)}
                        </p>
                      ))}
                      <Link
                        href="/reservations"
                        className="mt-2 inline-flex h-11 items-center justify-center rounded-lg border border-navy-900/30 px-3 text-sm font-semibold text-ink-900 hover:bg-navy-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-700"
                      >
                        Review reservations
                      </Link>
                    </div>
                  ) : null}

                  {tasks.length > 0 ? (
                    <div className="mt-1 border-t border-navy-900/10 pt-2 text-xs leading-relaxed text-ink-600">
                      {tasks.map((task) => (
                        <p key={task.id}>
                          <span className="font-semibold text-ink-900">
                            {task.type === "MAINTENANCE" ? "Maintenance" : "Housekeeping"}:
                          </span>{" "}
                          {task.description}
                        </p>
                      ))}
                      <Link href="/housekeeping" className="mt-1 inline-block font-semibold text-brass-700 underline underline-offset-2">
                        Open housekeeping
                      </Link>
                    </div>
                  ) : null}

                  {room.notes ? <p className="text-xs text-ink-600">Note: {room.notes}</p> : null}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
