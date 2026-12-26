import type { Metadata } from "next";
import { LandingPage } from "@/components/site/landing-page";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { getDraftWebsiteContent } from "@/lib/website";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Website preview",
  robots: { index: false, follow: false },
};

export default async function WebsitePreviewPage() {
  await requireAdminUser();
  const { content } = await getDraftWebsiteContent();
  return <LandingPage content={content} />;
}
