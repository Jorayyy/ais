import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";
import { getRecentAuditLogs } from "@/lib/audit";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Audit log" };

const BADGE_TONES = {
  neutral: "border-navy-900/20 bg-cream-50 text-ink-600",
  plum: "border-plum-700/35 bg-plum-100 text-plum-700",
  emerald: "border-emerald-700/35 bg-emerald-50 text-emerald-700",
  ocean: "border-ocean-700/40 bg-ocean-100 text-ocean-700",
  amber: "border-amber-700/40 bg-amber-100 text-amber-700",
  danger: "border-danger-700/35 bg-danger-700/10 text-danger-700",
};

function auditTone(action: string): string {
  if (action.includes("CANCEL") || action.includes("VOID")) return BADGE_TONES.danger;
  if (action === "TASK_START" || action === "TASK_COMPLETE") return BADGE_TONES.emerald;
  if (action.includes("CHECK_IN") || action === "CHECK_OUT" || action.includes("PAYMENT")) return BADGE_TONES.emerald;
  if (action.endsWith("_SAVE") || action === "PASSWORD_CHANGE" || action === "DISCOUNT_ADD") return BADGE_TONES.plum;
  if (action.startsWith("TASK_") || action.includes("EXTEND") || action.includes("LATE")) return BADGE_TONES.amber;
  if (action.startsWith("RESERVATION_") || action.includes("PRODUCT") || action.includes("ASSIGN") || action.includes("EDIT"))
    return BADGE_TONES.ocean;
  return BADGE_TONES.neutral;
}

export default async function AuditPage() {
  await requireAdminUser();
  const logs = await getRecentAuditLogs(100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Audit log"
        description="Recent staff actions across reservations, stays, housekeeping, settings, and accounts."
      />

      {logs.length === 0 ? (
        <EmptyState>No activity recorded yet.</EmptyState>
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900/10">
              {logs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-2.5 text-xs text-ink-600">
                    {formatPhtDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-ink-900">{log.user?.name ?? "System"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${auditTone(log.action)}`}
                    >
                      {log.action.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-ink-900">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
