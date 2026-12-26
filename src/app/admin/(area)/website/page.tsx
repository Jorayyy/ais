import type { Metadata } from "next";
import { WebsiteClient } from "@/components/admin/website-client";
import { requireAdminUser } from "@/lib/auth/page-guard";
import { getDraftWebsiteContent, getMediaAssets } from "@/lib/website";

export const metadata: Metadata = { title: "Website" };

export default async function AdminWebsitePage() {
  await requireAdminUser();
  const [{ content, publishedAt }, uploaded] = await Promise.all([
    getDraftWebsiteContent(),
    getMediaAssets(),
  ]);

  return (
    <WebsiteClient
      initialContent={content}
      publishedAt={publishedAt?.getTime() ?? null}
      initialUploads={uploaded}
    />
  );
}
