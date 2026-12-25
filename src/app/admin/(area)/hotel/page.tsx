import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { HotelClient } from "@/components/admin/hotel-client";
import { getHotelDetails } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";

export const metadata: Metadata = { title: "Hotel details" };

export default async function AdminHotelPage() {
  await requireAdminUser();
  const hotel = await getHotelDetails();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Hotel details" description="Shown on hotel documents such as receipts and invoices." />
      <HotelClient hotel={hotel} />
    </div>
  );
}
