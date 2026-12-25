import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import {
  EmptyState,
  Field,
  PageHeader,
  btnGhostClass,
  btnPrimaryClass,
  cardClass,
  inputClass,
} from "@/components/ui";
import { getReportData, resolveReportRange } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { formatCentavos } from "@/lib/money";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const { from, to } = resolveReportRange(params.from, params.to);
  const report = await getReportData(from, to);

  const tiles = [
    { label: "Revenue collected", value: formatCentavos(report.totalCollected), hint: `${report.paymentCount} payment${report.paymentCount === 1 ? "" : "s"}` },
    { label: "Check-ins", value: report.checkIns, hint: "Stays opened in range" },
    { label: "Check-outs", value: report.checkOuts, hint: "Stays closed in range" },
    {
      label: "Occupancy (est.)",
      value: `${report.occupancyPct}%`,
      hint: `${report.activeRooms} active room${report.activeRooms === 1 ? "" : "s"} · ${report.dayCount} day${report.dayCount === 1 ? "" : "s"}`,
    },
    { label: "Discounts given", value: formatCentavos(report.discountCentavos), hint: "Non-voided discounts" },
    {
      label: "Voided payments",
      value: report.voidedPaymentCount,
      hint: formatCentavos(report.voidedPaymentCentavos),
    },
    {
      label: "Voided charges",
      value: report.voidedItemCount,
      hint: formatCentavos(report.voidedItemCentavos),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports & analytics"
        description="Collections, occupancy, and voids for a date range. Manila time. Amounts are in pesos."
        actions={
          <Link
            href={`/admin/reports/export?from=${from}&to=${to}`}
            className={btnGhostClass}
          >
            <Download size={16} aria-hidden="true" />
            Export payments CSV
          </Link>
        }
      />

      <form method="get" action="/admin/reports" className={`${cardClass} flex flex-wrap items-end gap-3`}>
        <Field label="From" htmlFor="report-from" className="w-full sm:w-44">
          <input id="report-from" name="from" type="date" defaultValue={from} className={inputClass} />
        </Field>
        <Field label="To" htmlFor="report-to" className="w-full sm:w-44">
          <input id="report-to" name="to" type="date" defaultValue={to} className={inputClass} />
        </Field>
        <button type="submit" className={btnPrimaryClass}>
          Apply range
        </button>
        <Link href="/admin/reports" className={btnGhostClass}>
          Last 7 days
        </Link>
      </form>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3.5">
            <p className="text-[0.7rem] font-semibold tracking-[0.06em] text-ink-600 uppercase">{tile.label}</p>
            <p className="mt-1.5 font-display text-2xl leading-none font-bold text-ink-900">{tile.value}</p>
            <p className="mt-1.5 text-xs text-ink-600">{tile.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="flex flex-col gap-3">
          <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
            Daily collections
          </h2>
          {report.paymentCount === 0 ? (
            <EmptyState>No payments recorded in this range.</EmptyState>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
              <table className="w-full min-w-[22rem] text-left text-sm">
                <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5 text-right">Payments</th>
                    <th className="px-4 py-2.5 text-right">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-900/10">
                  {report.daily.map((day) => (
                    <tr key={day.dateKey} className={day.count === 0 ? "text-ink-600" : undefined}>
                      <td className="px-4 py-2 font-medium whitespace-nowrap">{day.dateKey}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{day.count}</td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums">
                        {formatCentavos(day.centavos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-navy-900/15 bg-cream-100/60">
                  <tr>
                    <td className="px-4 py-2.5 text-sm font-bold text-ink-900">Total</td>
                    <td className="px-4 py-2.5 text-right text-sm font-bold tabular-nums">{report.paymentCount}</td>
                    <td className="px-4 py-2.5 text-right text-sm font-bold tabular-nums">
                      {formatCentavos(report.totalCollected)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
              By payment method
            </h2>
            {report.byMethod.length === 0 ? (
              <EmptyState>No payments in this range.</EmptyState>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
                <table className="w-full min-w-[18rem] text-left text-sm">
                  <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Method</th>
                      <th className="px-4 py-2.5 text-right">Count</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-900/10">
                    {report.byMethod.map((row) => (
                      <tr key={row.method}>
                        <td className="px-4 py-2 font-medium">
                          {PAYMENT_METHOD_LABELS[row.method as keyof typeof PAYMENT_METHOD_LABELS] ?? row.method}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{row.count}</td>
                        <td className="px-4 py-2 text-right font-semibold tabular-nums">
                          {formatCentavos(row.centavos)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
              By rate plan
            </h2>
            {report.byRatePlan.length === 0 ? (
              <EmptyState>No payments in this range.</EmptyState>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
                <table className="w-full min-w-[18rem] text-left text-sm">
                  <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Rate plan</th>
                      <th className="px-4 py-2.5 text-right">Count</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-900/10">
                    {report.byRatePlan.map((row) => (
                      <tr key={row.name}>
                        <td className="px-4 py-2 font-medium">{row.name}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{row.count}</td>
                        <td className="px-4 py-2 text-right font-semibold tabular-nums">
                          {formatCentavos(row.centavos)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
