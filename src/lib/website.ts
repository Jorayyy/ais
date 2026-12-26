import { prisma } from "@/lib/prisma";
import { defaultSiteContent, parseSiteContent, type SiteContent } from "@/lib/site-content";

export async function getPublishedWebsiteContent(): Promise<SiteContent> {
  const row = await prisma.siteContent.findUnique({
    where: { id: "default" },
    select: { publishedJson: true },
  });
  return parseSiteContent(row?.publishedJson) ?? defaultSiteContent;
}

export async function getDraftWebsiteContent(): Promise<{
  content: SiteContent;
  publishedAt: Date | null;
}> {
  const row = await prisma.siteContent.findUnique({ where: { id: "default" } });
  const content =
    parseSiteContent(row?.draftJson) ??
    parseSiteContent(row?.publishedJson) ??
    defaultSiteContent;
  return { content, publishedAt: row?.publishedAt ?? null };
}

export async function getMediaAssets(): Promise<{ id: string; filename: string }[]> {
  return prisma.mediaAsset.findMany({
    select: { id: true, filename: true },
    orderBy: { createdAt: "desc" },
  });
}
