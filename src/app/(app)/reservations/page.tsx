import type { Metadata } from "next";
import Link from "next/link";
import { InlineForm } from "@/components/inline-form";
import {
  EmptyState,
  PageHeader,
  StatusPill,
  btnBrassClass,
  btnDangerClass,
  btnGhostClass,
  btnSuccessClass,
  inputClass,
} from "@/components/ui";
import { cancelReservationAction, checkInReservationAction } from "@/lib/actions/reservations";
import { requireDeskUser } from "@/lib/auth/page-guard";
import { getReservationsData } from "@/lib/frontdesk";
import { RESERVATION_STATUS_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Reservations" };

export default async function ReservationsPage() {
  await requireDeskUser();
  const { active, recent, todayStart, todayEnd } = await getReservationsData();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reservations"
        description="Rooms held for future and today's arrivals. Check a guest in when they reach the desk."
        actions={
          <Link href="/reservations/new" className={btnBrassClass}>
            New reservation
          </Link>
        }
      />

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold text-ink-900">Active holds</h2>
        {active.length === 0 ? (
          <EmptyState>No active reservations. Create one to hold a room for an arriving guest.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((reservation) => {
              const nights =
                reservation.ratePlan.kind === "HOURLY"
                  ? null
                  : Math.max(
                      1,
                      Math.round(
                        (reservation.plannedCheckOutAt.getTime() - reservation.plannedCheckInAt.getTime()) /
                          86_400_000,
                      ),
                    );
              const dueToday =
                reservation.plannedCheckInAt.getTime() >= todayStart.getTime() &&
                reservation.plannedCheckInAt.getTime() < todayEnd.getTime();
              const arrived =
                reservation.plannedCheckInAt.getTime() <= todayEnd.getTime() &&
                reservation.plannedCheckInAt.getTime() < new Date().getTime();
              return (
                <li
                  key={reservation.id}
                  className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold tracking-[0.08em] text-ink-600 uppercase tabular-nums slashed-zero">
                        {reservation.code}
                        {dueToday ? " · Arriving today" : ""}
                        {arrived && !dueToday ? " · Arrival date passed" : ""}
                      </p>
                      <p className="mt-1 font-display text-xl font-bold text-ink-900">
                        {reservation.guest.fullName}
                      </p>
                      <p className="text-sm text-ink-600">
                        {reservation.guest.mobile} · Room {reservation.room.number} ({reservation.room.floor === 0 ? "Ground" : `Floor ${reservation.room.floor}`})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-xl font-bold text-ink-900">
                        {formatCentavos(reservation.baseRateCentavos * (nights ?? 1))}
                      </p>
                      <p className="text-xs text-ink-600">
                        {reservation.ratePlan.name}
                        {reservation.rateBlock ? ` · ${reservation.rateBlock.label}` : ""}
                        {nights ? ` × ${nights} ${nights === 1 ? "night" : "nights"}` : ""}
                      </p>
                      {reservation.rateSource === "MANUAL_OVERRIDE" ? (
                        <p className="text-xs font-semibold text-brass-700">
                          Rate override{reservation.overrideReason ? `: ${reservation.overrideReason}` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="inline text-ink-600">Check-in: </dt>
                      <dd className="inline font-semibold text-ink-900">
                        {formatPhtDateTime(reservation.plannedCheckInAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-ink-600">Check-out: </dt>
                      <dd className="inline font-semibold text-ink-900">
                        {formatPhtDateTime(reservation.plannedCheckOutAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-ink-600">Guests: </dt>
                      <dd className="inline font-semibold text-ink-900">
                        {reservation.adults} adult{reservation.adults === 1 ? "" : "s"}
                        {reservation.children > 0 ? `, ${reservation.children} child${reservation.children === 1 ? "" : "ren"}` : ""}
                        {reservation.extraBeds > 0 ? `, ${reservation.extraBeds} extra bed${reservation.extraBeds === 1 ? "" : "s"}` : ""}
                      </dd>
                    </div>
                    {reservation.notes ? (
                      <div>
                        <dt className="inline text-ink-600">Notes: </dt>
                        <dd className="inline text-ink-900">{reservation.notes}</dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="mt-4 flex flex-col gap-3 border-t border-navy-900/10 pt-4 sm:flex-row sm:items-start">
                    <InlineForm
                      action={checkInReservationAction}
                      submitLabel="Check in now"
                      buttonClassName={btnSuccessClass}
                      confirm={`Check ${reservation.guest.fullName} into room ${reservation.room.number} now?`}
                    >
                      <input type="hidden" name="id" value={reservation.id} />
                    </InlineForm>
                    <InlineForm
                      action={cancelReservationAction}
                      submitLabel="Cancel"
                      buttonClassName={btnDangerClass}
                      confirm={`Cancel reservation ${reservation.code}?`}
                      className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <input type="hidden" name="id" value={reservation.id} />
                      <label htmlFor={`reason-${reservation.id}`} className="sr-only">
                        Cancellation reason
                      </label>
                      <input
                        id={`reason-${reservation.id}`}
                        name="reason"
                        placeholder="Cancellation reason (optional)"
                        className={`${inputClass} sm:max-w-xs`}
                      />
                    </InlineForm>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-ink-900">Recent bookings</h2>
          <ul className="divide-y divide-navy-900/10 rounded-2xl border border-navy-900/10 bg-cream-50 px-4">
            {recent.map((reservation) => (
              <li key={reservation.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-900">
                    {reservation.guest.fullName} · Room {reservation.room.number}
                  </p>
                  <p className="text-xs text-ink-600">
                    <span className="tabular-nums slashed-zero">{reservation.code}</span> ·{" "}
                    {formatPhtDateTime(reservation.plannedCheckInAt)} · {reservation.ratePlan.name}
                  </p>
                </div>
                <StatusPill status={reservation.status} label={RESERVATION_STATUS_LABELS[reservation.status]} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/dashboard" className={`${btnGhostClass} self-start`}>
        Back to room board
      </Link>
    </div>
  );
}
