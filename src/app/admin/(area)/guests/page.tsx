import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge, EmptyState, PageHeader, btnGhostClass, btnPrimaryClass, cardClass, inputClass } from "@/components/ui";
import { getGuestsData } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { ID_TYPE_LABELS } from "@/lib/labels";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Guests" };

export default async function AdminGuestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const { guests, query } = await getGuestsData(params.q ?? "");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Guest directory"
        description="Search guests by name, mobile number, ID number, or plate number. Open a guest to see stay and reservation history."
      />

      <form method="get" action="/admin/guests" className={`${cardClass} flex flex-wrap items-end gap-3`}>
        <label htmlFor="guest-search" className="sr-only">
          Search guests
        </label>
        <div className="relative min-w-[14rem] flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-600/60"
          />
          <input
            id="guest-search"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Name, mobile, ID, or plate"
            className={`${inputClass} pl-9`}
          />
        </div>
        <button type="submit" className={btnPrimaryClass}>
          Search
        </button>
        {query ? (
          <Link href="/admin/guests" className={btnGhostClass}>
            Clear
          </Link>
        ) : null}
      </form>

      {guests.length === 0 ? (
        <EmptyState>
          {query ? <>No guests match “{query}”. Try a different name, number, or plate.</> : "No guests yet."}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-900/10 bg-cream-50">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">
              <tr>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3 text-right">Stays</th>
                <th className="px-4 py-3">Last stay</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900/10">
              {guests.map((guest) => {
                const lastStay = guest.stays[0];
                return (
                  <tr key={guest.id} className="align-top">
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-ink-900">{guest.fullName}</p>
                      {guest.plateNumber ? (
                        <p className="text-xs text-ink-600">Plate <span className="tabular-nums slashed-zero">{guest.plateNumber}</span></p>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap tabular-nums slashed-zero text-ink-900">{guest.mobile}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-600 tabular-nums slashed-zero">
                      {guest.idType || guest.idNumber
                        ? `${guest.idType ? ID_TYPE_LABELS[guest.idType] : "ID"}${guest.idNumber ? ` · ${guest.idNumber}` : ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {guest._count.stays}
                      {guest._count.reservations > 0 ? (
                        <span className="block text-xs text-ink-600">{guest._count.reservations} res.</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5">
                      {lastStay ? (
                        <>
                          <p className="text-xs text-ink-600">
                            Room {lastStay.room.number} · {formatPhtDateTime(lastStay.checkInAt)}
                          </p>
                          <Badge tone={lastStay.status === "CHECKED_IN" ? "ocean" : "neutral"}>
                            {lastStay.status === "CHECKED_IN" ? "In house" : "Checked out"}
                          </Badge>
                        </>
                      ) : (
                        <span className="text-xs text-ink-600">No stays</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link href={`/admin/guests/${guest.id}`} className={`${btnGhostClass} h-9 px-3 text-xs`}>
                        View history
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
