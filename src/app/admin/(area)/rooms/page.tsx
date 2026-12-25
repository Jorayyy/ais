import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { RoomsClient } from "@/components/admin/rooms-client";
import { getRoomSettings } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";

export const metadata: Metadata = { title: "Rooms" };

export default async function AdminRoomsPage() {
  await requireAdminUser();
  const data = await getRoomSettings();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Rooms & room types"
        description="Set up room types first, then add rooms. Turn a room off to hide it from new bookings without deleting its history."
      />
      <RoomsClient data={data} />
    </div>
  );
}
