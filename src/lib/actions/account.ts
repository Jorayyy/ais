"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { actionUser, formStateFromZod, type FormState } from "./common";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "Use at least 8 characters.").max(200),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export async function changePasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;

  const parsed = passwordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const user = await prisma.user.findUnique({
    where: { id: access.user.id },
    select: { passwordHash: true, active: true },
  });
  if (!user || !user.active) return { formError: "Your account is no longer active." };
  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return { fieldErrors: { currentPassword: "Current password is incorrect." } };
  }

  await prisma.user.update({
    where: { id: access.user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });
  await logAudit({
    userId: access.user.id,
    action: "PASSWORD_CHANGE",
    entity: "User",
    entityId: access.user.id,
    summary: "Changed own password",
  });
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}
