import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, PageHeader, btnGhostClass } from "@/components/ui";
import { getShiftHistory } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { formatCentavos } from "@/lib/money";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Shift history" };

function varianceClass(variance: number): string {
  if (variance === 0) return "text-emerald-700";
  if (variance < 0) return "text-danger-700";
  return "text-amber-700";
}

export default async function AdminShiftsPage() {
  await requireAdminUser();
  const shifts = await getShiftHistory();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Shift history"
        description="Cashier shifts with collections, counted cash, and variance. Open a shift to inspect its payments."
      />

      {shifts.length === 0 ? (
        <EmptyState>No shifts recorded yet. Cashiers open a shift on the front desk shift report.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
          <table className="w-full min-w-[62rem] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
              <tr>
                <th className="px-4 py-3">Opened</th>
                <th className="px-4 py-3">Cashier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Closed by</th>
                <th className="px-4 py-3 text-right">Opening float</th>
                <th className="px-4 py-3 text-right">Collected</th>
                <th className="px-4 py-3 text-right">Expected cash</th>
                <th className="px-4 py-3 text-right">Counted cash</th>
                <th className="px-4 py-3 text-right">Variance</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900/10">
              {shifts.map((shift) => {
                const collected = shift.payments
                  .filter((payment) => !payment.voidedAt)
                  .reduce((sum, payment) => sum + payment.amountCentavos, 0);
                const variance =
                  shift.countedCashCentavos !== null && shift.expectedCashCentavos !== null
                    ? shift.countedCashCentavos - shift.expectedCashCentavos
                    : null;
                return (
                  <tr key={shift.id} className="align-top">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {formatPhtDateTime(shift.openedAt)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-ink-900">{shift.user.name}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={shift.status === "OPEN" ? "ocean" : "neutral"}>
                        {shift.status === "OPEN" ? "Open" : "Closed"}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {shift.closedBy ? (
                        <>
                          {shift.closedBy.name}
                          {shift.closedAt ? (
                            <span className="block">{formatPhtDateTime(shift.closedAt)}</span>
                          ) : null}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {formatCentavos(shift.openingFloatCentavos)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      {formatCentavos(collected)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {shift.expectedCashCentavos !== null ? formatCentavos(shift.expectedCashCentavos) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {shift.countedCashCentavos !== null ? formatCentavos(shift.countedCashCentavos) : "—"}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold tabular-nums ${
                        variance === null ? "text-ink-600" : varianceClass(variance)
                      }`}
                    >
                      {variance !== null ? formatCentavos(variance) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link href={`/admin/shifts/${shift.id}`} className={`${btnGhostClass} h-9 px-3 text-xs`}>
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
