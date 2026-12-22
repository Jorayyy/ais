import type { Metadata } from "next";
import { SettingsClient } from "@/components/settings-client";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { getSettingsData } from "@/lib/frontdesk";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requireAdminUser();

  const data = await getSettingsData();

  return <SettingsClient data={data} currentUserId={session.id} />;
}
