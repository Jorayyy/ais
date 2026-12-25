import type { Metadata } from "next";
import { Badge, EmptyState, PageHeader, btnPrimaryClass, selectClass, type BadgeTone } from "@/components/ui";
import { getAuditData } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import {
  FOLIO_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  RESERVATION_STATUS_LABELS,
  ROLE_LABELS,
} from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Audit & voids" };

function auditTone(action: string): BadgeTone {
  if (action.includes("CANCEL") || action.includes("VOID")) return "danger";
  if (action === "TASK_START" || action === "TASK_COMPLETE") return "emerald";
  if (action.includes("CHECK_IN") || action === "CHECK_OUT" || action.includes("PAYMENT")) return "emerald";
  if (action.endsWith("_SAVE") || action === "PASSWORD_CHANGE" || action === "DISCOUNT_ADD") return "plum";
  if (action.startsWith("TASK_") || action.includes("EXTEND") || action.includes("LATE")) return "amber";
  if (
    action.startsWith("RESERVATION_") ||
    action.includes("PRODUCT") ||
    action.includes("ASSIGN") ||
    action.includes("EDIT")
  ) {
    return "ocean";
  }
  return "neutral";
}

const TABLE_WRAP = "overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50";
const TH = "px-4 py-3";
const THEAD =
  "border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ staff?: string }>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const staffId = params.staff || undefined;
  const data = await getAuditData(staffId);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Audit & voids"
        description="Review voided payments, voided charges, cancelled reservations, and staff activity. Newest first."
      />

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
          Voided payments
        </h2>
        {data.voidedPayments.length === 0 ? (
          <EmptyState>No voided payments.</EmptyState>
        ) : (
          <div className={TABLE_WRAP}>
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Voided at</th>
                  <th className={TH}>Guest / room</th>
                  <th className={TH}>Method</th>
                  <th className={`${TH} text-right`}>Amount</th>
                  <th className={TH}>Received by</th>
                  <th className={TH}>Voided by</th>
                  <th className={TH}>Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {data.voidedPayments.map((payment) => (
                  <tr key={payment.id} className="align-top">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {payment.voidedAt ? formatPhtDateTime(payment.voidedAt) : "—"}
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
                    <td className="px-4 py-2.5 text-xs text-ink-600">{payment.voidedBy?.name ?? "—"}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{payment.voidReason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
          Voided charges
        </h2>
        {data.voidedFolioItems.length === 0 ? (
          <EmptyState>No voided charges.</EmptyState>
        ) : (
          <div className={TABLE_WRAP}>
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Voided at</th>
                  <th className={TH}>Guest / room</th>
                  <th className={TH}>Charge</th>
                  <th className={TH}>Kind</th>
                  <th className={`${TH} text-right`}>Amount</th>
                  <th className={TH}>Added by</th>
                  <th className={TH}>Voided by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {data.voidedFolioItems.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {item.voidedAt ? formatPhtDateTime(item.voidedAt) : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink-900">{item.stay.guest.fullName}</p>
                      <p className="text-xs text-ink-600">
                        Room {item.stay.room.number} · {item.stay.code}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">{item.description}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{FOLIO_KIND_LABELS[item.kind]}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      {formatCentavos(item.amountCentavos)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{item.createdBy.name}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{item.voidedBy?.name ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="border-b border-navy-900/10 pb-2 font-display text-xl font-bold text-ink-900">
          Cancelled reservations
        </h2>
        {data.cancelledReservations.length === 0 ? (
          <EmptyState>No cancelled reservations.</EmptyState>
        ) : (
          <div className={TABLE_WRAP}>
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Cancelled at</th>
                  <th className={TH}>Guest</th>
                  <th className={TH}>Room</th>
                  <th className={TH}>Planned stay</th>
                  <th className={TH}>Created by</th>
                  <th className={TH}>Reason</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {data.cancelledReservations.map((reservation) => (
                  <tr key={reservation.id} className="align-top">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {reservation.cancelledAt ? formatPhtDateTime(reservation.cancelledAt) : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink-900">{reservation.guest.fullName}</p>
                      <p className="text-xs text-ink-600">{reservation.guest.mobile}</p>
                    </td>
                    <td className="px-4 py-2.5">Room {reservation.room.number}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">
                      {formatPhtDateTime(reservation.plannedCheckInAt)}
                      <span className="block">to {formatPhtDateTime(reservation.plannedCheckOutAt)}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{reservation.createdBy.name}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600">{reservation.cancelReason ?? "—"}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="danger">{RESERVATION_STATUS_LABELS[reservation.status]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-navy-900/10 pb-2">
          <h2 className="font-display text-xl font-bold text-ink-900">Staff activity</h2>
          <form method="get" action="/admin/audit" className="flex items-end gap-2">
            <div>
              <label htmlFor="audit-staff" className="sr-only">
                Filter by staff
              </label>
              <select id="audit-staff" name="staff" defaultValue={staffId ?? ""} className={`${selectClass} h-10 w-52`}>
                <option value="">All staff</option>
                {data.staff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {ROLE_LABELS[member.role]}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className={`${btnPrimaryClass} h-10 px-3 text-xs`}>
              Filter
            </button>
          </form>
        </div>
        {data.logs.length === 0 ? (
          <EmptyState>No activity recorded yet.</EmptyState>
        ) : (
          <div className={TABLE_WRAP}>
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>When</th>
                  <th className={TH}>Staff</th>
                  <th className={TH}>Action</th>
                  <th className={TH}>Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/10">
                {data.logs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-600">
                      {formatPhtDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-ink-900">{log.user?.name ?? "System"}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={auditTone(log.action)}>{log.action.replaceAll("_", " ")}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-ink-900">{log.summary}</td>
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
