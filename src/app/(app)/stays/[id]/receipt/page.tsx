import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { btnGhostClass } from "@/components/ui";
import { requireDeskUser } from "@/lib/auth/page-guard";
import { getStayDetail } from "@/lib/frontdesk";
import { PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requireDeskUser();
  const { id } = await params;
  const stay = await getStayDetail(id);
  if (!stay) notFound();

  const lines = stay.folioItems.filter((item) => !item.voidedAt);
  const payments = stay.payments.filter((payment) => !payment.voidedAt);
  const summary = summarizeFolio(stay.folioItems);
  const paid = payments.reduce((sum, payment) => sum + payment.amountCentavos, 0);
  const balance = balanceDue(summary.totalCentavos, stay.payments);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 print:max-w-none">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/stays/${stay.id}`} className={btnGhostClass}>
          Back to folio
        </Link>
        <PrintButton />
      </div>

      <article className="rounded-2xl border border-navy-900/15 bg-cream-50 p-5 text-ink-900 shadow-[0_2px_10px_rgba(11,29,58,0.08)] sm:p-7 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="border-b-2 border-brass-500 pb-3 text-center">
          <p className="font-display text-2xl font-black tracking-[-0.02em]">AIS HOTEL</p>
          <p className="mt-1 text-xs font-semibold tracking-[0.28em] text-ink-600 uppercase">
            {stay.status === "CHECKED_OUT" ? "Guest receipt" : "Folio statement"}
          </p>
        </header>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-ink-600">Receipt no.</dt>
            <dd className="font-semibold tabular-nums slashed-zero">{stay.code}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-600">Room</dt>
            <dd className="font-semibold">
              {stay.room.number} · {stay.room.roomType.name}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-ink-600">Guest</dt>
            <dd className="font-semibold">{stay.guest.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-600">Checked in</dt>
            <dd className="font-semibold">{formatPhtDateTime(stay.checkInAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-600">
              {stay.checkedOutAt ? "Checked out" : "Expected check-out"}
            </dt>
            <dd className="font-semibold">
              {formatPhtDateTime(stay.checkedOutAt ?? stay.expectedCheckOutAt)}
            </dd>
          </div>
        </dl>

        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-navy-900/20 text-left text-xs tracking-[0.06em] text-ink-600 uppercase">
              <th scope="col" className="py-2 pr-2 font-semibold">
                Description
              </th>
              <th scope="col" className="py-2 pr-2 text-center font-semibold">
                Qty
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((item) => (
              <tr key={item.id} className="border-b border-navy-900/10 align-top">
                <td className="py-2 pr-2">{item.description}</td>
                <td className="py-2 pr-2 text-center">{item.qty}</td>
                <td className="py-2 text-right whitespace-nowrap">{formatCentavos(item.amountCentavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-4 flex flex-col gap-1.5 text-sm">
          {summary.discountsCentavos > 0 ? (
            <div className="flex justify-between">
              <dt className="text-ink-600">Discounts</dt>
              <dd>{formatCentavos(-summary.discountsCentavos)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-navy-900/20 pt-2 text-base font-bold">
            <dt>Total charges</dt>
            <dd>{formatCentavos(summary.totalCentavos)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-600">Paid</dt>
            <dd>{formatCentavos(paid)}</dd>
          </div>
          <div className="flex justify-between border-t border-navy-900/20 pt-2 text-base font-bold">
            <dt>Balance</dt>
            <dd className={balance > 0 ? "text-danger-700" : ""}>{formatCentavos(balance)}</dd>
          </div>
        </dl>

        {payments.length > 0 ? (
          <div className="mt-4 border-t border-navy-900/10 pt-3">
            <h2 className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Payments</h2>
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {PAYMENT_METHOD_LABELS[payment.method]}
                    {payment.reference ? ` · ${payment.reference}` : ""} · {formatPhtDateTime(payment.paidAt)}
                  </span>
                  <span className="font-semibold">{formatCentavos(payment.amountCentavos)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="mt-6 text-center text-xs leading-relaxed text-ink-600">
          Thank you for staying with AIS HOTEL. This receipt is issued in Philippine pesos.
        </p>
      </article>
    </div>
  );
}
