import type { Metadata } from "next";
import { PrintButton } from "@/components/print-button";
import {
  EmptyState,
  PageHeader,
  btnPrimaryClass,
  inputClass,
  labelClass,
} from "@/components/ui";
import { requireDeskUser } from "@/lib/auth/page-guard";
import { getShiftReport } from "@/lib/frontdesk";
import { PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime, formatPhtTime, phtDateKey } from "@/lib/time";

export const metadata: Metadata = { title: "Shift report" };

export default async function ShiftPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  await requireDeskUser();
  const params = await searchParams;
  const today = phtDateKey(new Date());
  const requested = typeof params.date === "string" ? params.date : "";
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today;
  const report = await getShiftReport(dateKey);
  const now = new Date();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Shift handover"
        description="Everything the next cashier needs for the day, built from payment and stay timestamps. No shift needs to be opened."
        actions={<PrintButton />}
      />

      <form method="get" action="/shift" className="flex flex-wrap items-end gap-3 rounded-2xl border border-navy-900/10 bg-cream-50 p-4 print:hidden">
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className={labelClass}>
            Report date (Manila)
          </label>
          <input id="date" name="date" type="date" defaultValue={dateKey} className={`${inputClass} w-44`} />
        </div>
        <button type="submit" className={btnPrimaryClass}>
          Show day
        </button>
        <p className="text-xs text-ink-600">
          Showing {formatPhtDateTime(report.start)} to {formatPhtDateTime(new Date(report.end.getTime() - 1))}
        </p>
      </form>

      <section aria-label="Collections" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Collected</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatCentavos(report.totalCollected)}</p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Check-ins</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{report.checkIns.length}</p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Check-outs</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{report.checkOuts.length}</p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Open balance</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatCentavos(report.outstanding)}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Collections by method</h2>
          {report.payments.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No payments recorded on this date.</p>
          ) : (
            <>
              <ul className="mt-2 divide-y divide-navy-900/10 text-sm">
                {Object.entries(PAYMENT_METHOD_LABELS).map(([method, label]) => {
                  const entry = report.byMethod.get(method);
                  if (!entry) return null;
                  return (
                    <li key={method} className="flex justify-between gap-3 py-2">
                      <span className="text-ink-600">
                        {label} <span className="text-xs">({entry.count})</span>
                      </span>
                      <span className="font-semibold text-ink-900">{formatCentavos(entry.centavos)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex justify-between gap-3 border-t border-navy-900/20 pt-2 text-sm font-bold text-ink-900">
                <span>Total</span>
                <span>{formatCentavos(report.totalCollected)}</span>
              </div>
              {report.cashTenderedChange > 0 ? (
                <p className="mt-2 text-xs text-ink-600">
                  Cash change handed back: {formatCentavos(report.cashTenderedChange)}. Count the drawer against cash
                  collections only.
                </p>
              ) : null}
            </>
          )}
          {report.voidedPayments.length > 0 ? (
            <div className="mt-4 border-t border-navy-900/10 pt-3">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-danger-700 uppercase">Voided today</h3>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {report.voidedPayments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap justify-between gap-2 text-ink-600">
                    <span>
                      {formatPhtTime(payment.paidAt)} · Room {payment.stay.room.number} ·{" "}
                      {PAYMENT_METHOD_LABELS[payment.method]}
                      {payment.voidedBy ? ` · voided by ${payment.voidedBy.name}` : ""}
                    </span>
                    <span className="line-through">{formatCentavos(payment.amountCentavos)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Payments received</h2>
          {report.payments.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No payments yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy-900/10">
              {report.payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink-900">
                      {payment.stay.guest.fullName} · Room {payment.stay.room.number}
                    </p>
                    <p className="text-xs text-ink-600">
                      {formatPhtTime(payment.paidAt)} · {PAYMENT_METHOD_LABELS[payment.method]}
                      {payment.reference ? ` · ${payment.reference}` : ""} · by {payment.receivedBy.name}
                      {payment.changeCentavos ? ` · change ${formatCentavos(payment.changeCentavos)}` : ""}
                    </p>
                  </div>
                  <span className="font-bold text-ink-900">{formatCentavos(payment.amountCentavos)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Still in house</h2>
          {report.openStays.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No guests in house.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy-900/10">
              {report.openStays.map((stay) => {
                const balance = Math.max(
                  0,
                  balanceDue(summarizeFolio(stay.folioItems).totalCentavos, stay.payments),
                );
                const overdue = stay.expectedCheckOutAt.getTime() < now.getTime();
                return (
                  <li key={stay.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-ink-900">
                        Room {stay.room.number} · {stay.guest.fullName}
                      </p>
                      <p className={overdue ? "text-xs font-semibold text-danger-700" : "text-xs text-ink-600"}>
                        {overdue ? "Overdue · was due " : "Due out "}
                        {formatPhtDateTime(stay.expectedCheckOutAt)}
                      </p>
                    </div>
                    <span className={`font-bold ${balance > 0 ? "text-danger-700" : "text-ink-900"}`}>
                      {formatCentavos(balance)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Expected arrivals</h2>
          {report.reservationsToday.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No reservations expected on this date.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy-900/10">
              {report.reservationsToday.map((reservation) => (
                <li key={reservation.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink-900">
                      {reservation.guest.fullName} · Room {reservation.room.number}
                    </p>
                    <p className="text-xs text-ink-600">
                      {formatPhtTime(reservation.plannedCheckInAt)} ·{" "}
                      <span className="tabular-nums slashed-zero">{reservation.code}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Check-ins on this date</h2>
          {report.checkIns.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No check-ins.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy-900/10 text-sm">
              {report.checkIns.map((stay) => (
                <li key={stay.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <span className="font-semibold text-ink-900">
                    {stay.guest.fullName} · Room {stay.room.number}
                  </span>
                  <span className="text-xs text-ink-600">{formatPhtTime(stay.checkInAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold text-ink-900">Check-outs on this date</h2>
          {report.checkOuts.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No check-outs.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy-900/10 text-sm">
              {report.checkOuts.map((stay) => (
                <li key={stay.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <span className="font-semibold text-ink-900">
                    {stay.guest.fullName} · Room {stay.room.number}
                  </span>
                  <span className="text-xs text-ink-600">
                    {stay.checkedOutAt ? formatPhtTime(stay.checkedOutAt) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
        <h2 className="font-display text-xl font-bold text-ink-900">Handover tasks</h2>
        {report.openTasks.length === 0 ? (
          <EmptyState>No open housekeeping or maintenance tasks.</EmptyState>
        ) : (
          <ul className="mt-2 divide-y divide-navy-900/10 text-sm">
            {report.openTasks.map((task) => (
              <li key={task.id} className="py-2">
                <span className="font-semibold text-ink-900">Room {task.room.number}</span> · {task.description}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
