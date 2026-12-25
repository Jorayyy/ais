import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { RatePlansClient } from "@/components/admin/rate-plans-client";
import { getRatePlanSettings } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";

export const metadata: Metadata = { title: "Rate plans" };

export default async function AdminRatesPage() {
  await requireAdminUser();
  const data = await getRatePlanSettings();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Rate plans"
        description="Pricing per room type: how long each stay lasts and what it costs. Changes apply to the front desk immediately."
      />
      <RatePlansClient data={data} />
    </div>
  );
}
