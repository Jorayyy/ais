import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { StaffClient } from "@/components/admin/staff-client";
import { getStaffSettings } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";

export const metadata: Metadata = { title: "Staff" };

export default async function AdminStaffPage() {
  const session = await requireAdminUser();
  const staff = await getStaffSettings();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Staff accounts"
        description="People who can sign in. Front desk handles stays, housekeeping sees only housekeeping tasks, and administrators manage this console."
      />
      <StaffClient staff={staff} currentUserId={session.id} />
    </div>
  );
}
