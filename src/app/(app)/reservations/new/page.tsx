import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingForm } from "@/components/booking-form";
import { PageHeader, btnGhostClass } from "@/components/ui";
import { getSession } from "@/lib/auth/session";
import { getActivePlanOptions, getBookableRoomOptions } from "@/lib/frontdesk";
import { nextQuarterHourLocalValue } from "@/lib/time";

export const metadata: Metadata = { title: "New reservation" };

export default async function NewReservationPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [rooms, plans] = await Promise.all([getBookableRoomOptions(), getActivePlanOptions()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="New reservation"
        description="Hold a room for a future or today's arrival. The room stays blocked until the guest checks in or the booking is cancelled."
        actions={
          <Link href="/reservations" className={btnGhostClass}>
            All reservations
          </Link>
        }
      />
      <BookingForm
        mode="reservation"
        rooms={rooms}
        plans={plans}
        role={session.role}
        defaultCheckIn={nextQuarterHourLocalValue()}
      />
    </div>
  );
}
