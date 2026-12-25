import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, EmptyState, PageHeader, btnGhostClass, cardClass } from "@/components/ui";
import { getShiftDetail } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Shift" };

export default async function AdminShiftDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminUser();
  const { id } = await params;
  const shift = await getShiftDetail(id);
  if (!shift) notFound();

  const activePayments = shift.payments.filter((payment) => !payment.voidedAt);
  const collected = activePayments.reduce((sum, payment) => sum + payment.amountCentavos, 0);
  const voided = shift.payments.filter((payment) => payment.voidedAt);
  const variance =
    shift.countedCashCentavos !== null && shift.expectedCashCentavos !== null
      ? shift.countedCashCentavos - shift.expectedCashCentavos
      : null;

  const byMethod = new Map<string, { count: number; centavos: number }>();
  for (const payment of activePayments) {
    const entry = byMethod.get(payment.method) ?? { count: 0, centavos: 0 };
    entry.count += 1;
    entry.centavos += payment.amountCentavos;
    byMethod.set(payment.method, entry);
  }

  const tiles = [
    { label: "Opening float", value: formatCentavos(shift.openingFloatCentavos) },
    { label: "Collected", value: formatCentavos(collected), hint: `${activePayments.length} payment${activePayments.length === 1 ? "" : "s"}` },
    {
      label: "Expected cash",
      value: shift.expectedCashCentavos !== null ? formatCentavos(shift.expectedCashCentavos) : "—",
    },
    {
      label: "Counted cash",
      value: shift.countedCashCentavos !== null ? formatCentavos(shift.countedCashCentavos) : "—",
    },
    {
      label: "Variance",
      value: variance !== null ? formatCentavos(variance) : "—",
      tone: variance === null ? undefined : variance === 0 ? "text-emerald-700" : variance < 0 ? "text-danger-700" : "text-amber-700",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Shift · ${shift.user.name}`}
        description={`Opened ${formatPhtDateTime(shift.openedAt)}${shift.closedAt ? ` · closed ${formatPhtDateTime(shift.closedAt)}` : " · still open"}. Manila time.`}
        actions={
          <Link href="/admin/shifts" className={btnGhostClass}>
            All shifts
          </Link>
        }
      />

      <section aria-label="Shift summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3.5">
            <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">{tile.label}</p>
            <p className={`mt-1.5 font-display text-2xl leading-none font-bold ${tile.tone ?? "text-ink-900"}`}>
              {tile.value}
            </p>
            {tile.hint ? <p className="mt-1.5 text-xs text-ink-600">{tile.hint}</p> : null}
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)]">
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 border-b border-navy-900/10 pb-2">
            <h2 className="font-display text-xl font-bold text-ink-900">Payments</h2>
            <Badge tone={shift.status === "OPEN" ? "ocean" : "neutral"}>
              {shift.status === "OPEN" ? "Open" : "Closed"}
            </Badge>
          </div>
          {shift.payments.length === 0 ? (
            <EmptyState>No payments recorded on this shift.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Paid at</th>
                    <th className="px-4 py-3">Guest / room</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Received by</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/10">
                  {shift.payments.map((payment) => (
                    <tr key={payment.id} className={payment.voidedAt ? "text-ink-600" : undefined}>
                      <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                        {formatPhtDateTime(payment.paidAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-ink-900">{payment.stay.guest.fullName}</p>
                        <p className="text-xs text-ink-600">
                          Room {payment.stay.room.number} ·{" "}
                          <span className="tabular-nums slashed-zero">{payment.stay.code}</span>
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        {PAYMENT_METHOD_LABELS[payment.method]}
                        {payment.reference ? (
                          <span className="block text-xs text-ink-600">
                            Ref <span className="tabular-nums slashed-zero">{payment.reference}</span>
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {formatCentavos(payment.amountCentavos)}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-ink-600">{payment.receivedBy.name}</td>
                      <td className="px-4 py-2.5">
                        {payment.voidedAt ? (
                          <>
                            <Badge tone="danger">Voided</Badge>
                            <p className="mt-1 text-xs text-ink-600">
                              {payment.voidedBy?.name ?? "Staff"}
                              {payment.voidReason ? ` · ${payment.voidReason}` : ""}
                            </p>
                          </>
                        ) : (
                          <Badge tone="emerald">Posted</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {voided.length > 0 ? (
            <p className="text-xs leading-relaxed text-ink-600">
              {voided.length} voided payment{voided.length === 1 ? "" : "s"} on this shift totaling{" "}
              {formatCentavos(voided.reduce((sum, payment) => sum + payment.amountCentavos, 0))}. Voided payments are
              excluded from collections.
            </p>
          ) : null}
        </section>

        <div className="flex flex-col gap-4">
          <section className={cardClass}>
            <h2 className="font-display text-lg font-bold text-ink-900">Collections by method</h2>
            {byMethod.size === 0 ? (
              <p className="mt-2 text-sm text-ink-600">No collected payments on this shift.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {[...byMethod.entries()].map(([method, entry]) => (
                  <li key={method} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink-600">
                      {PAYMENT_METHOD_LABELS[method as keyof typeof PAYMENT_METHOD_LABELS] ?? method} · {entry.count}
                    </span>
                    <span className="font-semibold tabular-nums text-ink-900">{formatCentavos(entry.centavos)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="font-display text-lg font-bold text-ink-900">Shift details</h2>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Cashier</dt>
                <dd className="text-right font-semibold">{shift.user.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Closed by</dt>
                <dd className="text-right font-semibold">{shift.closedBy?.name ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Opened</dt>
                <dd className="text-right font-semibold">{formatPhtDateTime(shift.openedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Closed</dt>
                <dd className="text-right font-semibold">
                  {shift.closedAt ? formatPhtDateTime(shift.closedAt) : "—"}
                </dd>
              </div>
            </dl>
            {shift.notes ? (
              <p className="mt-3 border-t border-navy-900/10 pt-3 text-sm leading-relaxed text-ink-600">
                Note: {shift.notes}
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
