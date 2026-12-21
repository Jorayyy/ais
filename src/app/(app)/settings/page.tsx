import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/settings-client";
import { getSession } from "@/lib/auth/session";
import { getSettingsData } from "@/lib/frontdesk";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/dashboard");

  const data = await getSettingsData();

  return <SettingsClient data={data} currentUserId={session.id} />;
}
