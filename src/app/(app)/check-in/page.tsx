import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingForm } from "@/components/booking-form";
import { PageHeader } from "@/components/ui";
import { getSession } from "@/lib/auth/session";
import { getActivePlanOptions, getAvailableRoomOptions } from "@/lib/frontdesk";

export const metadata: Metadata = { title: "Walk-in check-in" };

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string | string[] }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const roomParam = typeof params.room === "string" ? params.room : undefined;
  const [rooms, plans] = await Promise.all([getAvailableRoomOptions(), getActivePlanOptions()]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Walk-in check-in"
        description="Register a guest staying now. The room charge and any extra bed or person fees go straight to the folio."
      />
      <BookingForm mode="walkin" rooms={rooms} plans={plans} role={session.role} initialRoomId={roomParam} />
    </div>
  );
}
