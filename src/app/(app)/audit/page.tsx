import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";
import { getRecentAuditLogs } from "@/lib/audit";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Audit log" };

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
                    <span className="inline-flex items-center rounded-full border border-navy-900/20 px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] text-ink-900 uppercase">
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
