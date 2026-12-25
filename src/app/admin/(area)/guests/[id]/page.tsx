import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, EmptyState, PageHeader, btnGhostClass, cardClass, type BadgeTone } from "@/components/ui";
import { getGuestDetail } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { ID_TYPE_LABELS, RESERVATION_STATUS_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Guest history" };

const RESERVATION_TONES: Record<string, BadgeTone> = {
  RESERVED: "amber",
  FULFILLED: "emerald",
  CANCELLED: "danger",
  NO_SHOW: "neutral",
};

export default async function AdminGuestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminUser();
  const { id } = await params;
  const guest = await getGuestDetail(id);
  if (!guest) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={guest.fullName}
        description={`Guest record created ${formatPhtDateTime(guest.createdAt)}. Manila time.`}
        actions={
          <Link href="/admin/guests" className={btnGhostClass}>
            All guests
          </Link>
        }
      />

      <section className={cardClass}>
        <h2 className="font-display text-lg font-bold text-ink-900">Contact details</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-600">Mobile</dt>
            <dd className="font-semibold tabular-nums slashed-zero text-ink-900">{guest.mobile}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-600">ID</dt>
            <dd className="text-right font-semibold tabular-nums slashed-zero text-ink-900">
              {guest.idType || guest.idNumber
                ? `${guest.idType ? ID_TYPE_LABELS[guest.idType] : "ID"}${guest.idNumber ? ` · ${guest.idNumber}` : ""}`
                : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-600">Plate number</dt>
            <dd className="font-semibold tabular-nums slashed-zero text-ink-900">{guest.plateNumber ?? "—"}</dd>
          </div>
        </dl>
        {guest.notes ? (
          <p className="mt-3 border-t border-navy-900/10 pt-3 text-sm leading-relaxed text-ink-600">
            Note: {guest.notes}
          </p>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
          Stay history
        </h2>
        {guest.stays.length === 0 ? (
          <EmptyState>No stays recorded for this guest.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Stay</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Rate plan</th>
                  <th className="px-4 py-3">Check-in</th>
                  <th className="px-4 py-3">Check-out</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {guest.stays.map((stay) => {
                  const total = summarizeFolio(stay.folioItems).totalCentavos;
                  const balance = Math.max(0, balanceDue(total, stay.payments));
                  return (
                    <tr key={stay.id} className="align-top">
                      <td className="px-4 py-2.5 font-semibold whitespace-nowrap text-ink-900">{stay.code}</td>
                      <td className="px-4 py-2.5">Room {stay.room.number}</td>
                      <td className="px-4 py-2.5 text-xs text-ink-600">{stay.ratePlan.name}</td>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                        {formatPhtDateTime(stay.checkInAt)}
                      </td>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                        {stay.checkedOutAt ? formatPhtDateTime(stay.checkedOutAt) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatCentavos(total)}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-semibold tabular-nums ${
                          balance > 0 ? "text-danger-700" : "text-emerald-700"
                        }`}
                      >
                        {balance > 0 ? formatCentavos(balance) : "Settled"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={stay.status === "CHECKED_IN" ? "ocean" : "neutral"}>
                          {stay.status === "CHECKED_IN" ? "In house" : "Checked out"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">Reservations</h2>
        {guest.reservations.length === 0 ? (
          <EmptyState>No reservations recorded for this guest.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Rate plan</th>
                  <th className="px-4 py-3">Planned in</th>
                  <th className="px-4 py-3">Planned out</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {guest.reservations.map((reservation) => (
                  <tr key={reservation.id} className="align-top">
                    <td className="px-4 py-2.5 font-semibold whitespace-nowrap text-ink-900">{reservation.code}</td>
                    <td className="px-4 py-2.5">Room {reservation.room.number}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{reservation.ratePlan.name}</td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {formatPhtDateTime(reservation.plannedCheckInAt)}
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {formatPhtDateTime(reservation.plannedCheckOutAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={RESERVATION_TONES[reservation.status] ?? "neutral"}>
                        {RESERVATION_STATUS_LABELS[reservation.status]}
                      </Badge>
                      {reservation.cancelReason ? (
                        <p className="mt-1 text-xs text-ink-600">{reservation.cancelReason}</p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
