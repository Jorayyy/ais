"use server";

import { revalidatePath } from "next/cache";
import { actionUser, adminOnly } from "@/lib/actions/common";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { contentError, siteContentSchema, type SiteContent } from "@/lib/site-content";
import type { Prisma } from "@/generated/prisma/client";

export type WebsiteSaveResult = { savedAt?: number; error?: string };
export type WebsitePublishResult = { publishedAt?: number; error?: string };

function validate(raw: string): { content: SiteContent } | { error: string } {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { error: "Content could not be read." };
  }
  const parsed = siteContentSchema.safeParse(value);
  if (!parsed.success) return { error: contentError(parsed.error) };
  return { content: parsed.data };
}

function asJson(content: SiteContent): Prisma.InputJsonValue {
  return content as unknown as Prisma.InputJsonValue;
}

export async function saveWebsiteDraftAction(raw: string): Promise<WebsiteSaveResult> {
  const access = await actionUser();
  if ("state" in access) return { error: access.state.formError ?? "Your session expired." };
  const denied = adminOnly(access.user);
  if (denied) return { error: denied.formError };

  const valid = validate(raw);
  if ("error" in valid) return { error: valid.error };

  try {
    await prisma.siteContent.upsert({
      where: { id: "default" },
      update: { draftJson: asJson(valid.content) },
      create: { id: "default", draftJson: asJson(valid.content) },
    });
  } catch {
    return { error: "Could not save the draft. Try again." };
  }
  return { savedAt: Date.now() };
}

export async function publishWebsiteAction(raw: string): Promise<WebsitePublishResult> {
  const access = await actionUser();
  if ("state" in access) return { error: access.state.formError ?? "Your session expired." };
  const denied = adminOnly(access.user);
  if (denied) return { error: denied.formError };

  const valid = validate(raw);
  if ("error" in valid) return { error: valid.error };
  const json = asJson(valid.content);
  const now = new Date();

  try {
    await prisma.siteContent.upsert({
      where: { id: "default" },
      update: { draftJson: json, publishedJson: json, publishedAt: now },
      create: { id: "default", draftJson: json, publishedJson: json, publishedAt: now },
    });
  } catch {
    return { error: "Could not publish the website. Try again." };
  }

  await logAudit({
    userId: access.user.id,
    action: "WEBSITE_PUBLISH",
    entity: "SiteContent",
    entityId: "default",
    summary: "Published website content",
  });
  revalidatePath("/");
  return { publishedAt: now.getTime() };
}
