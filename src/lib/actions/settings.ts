"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { RATE_PLAN_KINDS, ratePlanInputSchema, ratePlanUpdateSchema } from "@/lib/rates/schema";
import { parsePesoToCentavos } from "@/lib/money";
import {
  actionUser,
  adminOnly,
  checkbox,
  dbError,
  formStateFromZod,
  optionalPeso,
  optionalText,
  peso,
  text,
  type FormState,
} from "./common";

const roomTypeSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Name is required").max(60),
  description: z.string().trim().max(300).optional(),
  capacity: z.coerce.number().int().min(1, "At least 1 guest").max(20, "Too many guests"),
  extraBedFee: peso,
  extraPersonFee: peso,
  active: z.boolean(),
});

export async function saveRoomTypeAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = roomTypeSchema.safeParse({
    id: text(formData, "id") || undefined,
    name: text(formData, "name"),
    description: optionalText(formData, "description") ?? undefined,
    capacity: text(formData, "capacity"),
    extraBedFee: text(formData, "extraBedFee"),
    extraPersonFee: text(formData, "extraPersonFee"),
    active: checkbox(formData, "active"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const data = {
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    capacity: parsed.data.capacity,
    extraBedFeeCentavos: parsed.data.extraBedFee,
    extraPersonFeeCentavos: parsed.data.extraPersonFee,
    active: parsed.data.active,
  };

  try {
    if (parsed.data.id) {
      await prisma.roomType.update({ where: { id: parsed.data.id }, data });
    } else {
      await prisma.roomType.create({ data });
    }
  } catch (error) {
    return { formError: dbError(error) };
  }
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

const roomSchema = z.object({
  id: z.string().optional(),
  number: z.string().trim().min(1, "Room number is required").max(10),
  floor: z.coerce.number().int().min(0, "Floor cannot be negative").max(99),
  roomTypeId: z.string().min(1, "Choose a room type"),
  notes: z.string().trim().max(200).optional(),
  active: z.boolean(),
});

export async function saveRoomAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = roomSchema.safeParse({
    id: text(formData, "id") || undefined,
    number: text(formData, "number"),
    floor: text(formData, "floor"),
    roomTypeId: text(formData, "roomTypeId"),
    notes: optionalText(formData, "notes") ?? undefined,
    active: checkbox(formData, "active"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const data = {
    number: parsed.data.number,
    floor: parsed.data.floor,
    roomTypeId: parsed.data.roomTypeId,
    notes: parsed.data.notes ?? null,
    active: parsed.data.active,
  };

  try {
    if (parsed.data.id) {
      await prisma.room.update({ where: { id: parsed.data.id }, data });
    } else {
      await prisma.room.create({ data });
    }
  } catch (error) {
    return { formError: dbError(error) };
  }
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

const planBaseSchema = z.object({
  id: z.string().optional(),
  roomTypeId: z.string().min(1, "Choose a room type"),
  name: z.string().trim().min(1, "Name is required").max(60),
  kind: z.enum(RATE_PLAN_KINDS),
  description: z.string().trim().max(300).optional(),
  checkOutTime: z.string().trim().optional(),
  graceMinutes: z.coerce.number().int().min(0).max(240),
  lateCheckoutHourly: optionalPeso,
  validFrom: z.string().trim().optional(),
  validUntil: z.string().trim().optional(),
  active: z.boolean(),
});

export async function saveRatePlanAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = planBaseSchema.safeParse({
    id: text(formData, "id") || undefined,
    roomTypeId: text(formData, "roomTypeId"),
    name: text(formData, "name"),
    kind: text(formData, "kind"),
    description: optionalText(formData, "description") ?? undefined,
    checkOutTime: text(formData, "checkOutTime") || undefined,
    graceMinutes: text(formData, "graceMinutes") || "15",
    lateCheckoutHourly: text(formData, "lateCheckoutHourly"),
    validFrom: text(formData, "validFrom") || undefined,
    validUntil: text(formData, "validUntil") || undefined,
    active: checkbox(formData, "active"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const labels = formData.getAll("blockLabel").map(String);
  const hoursRaw = formData.getAll("blockHours").map(String);
  const pricesRaw = formData.getAll("blockPrice").map(String);
  const actives = formData.getAll("blockActive").map((value) => value === "on");
  const fieldErrors: Record<string, string> = {};
  const blocks: { label: string; hours: number; priceCentavos: number; active: boolean; sortOrder: number }[] = [];

  for (let index = 0; index < hoursRaw.length; index += 1) {
    const hours = Number(hoursRaw[index]);
    const priceRaw = (pricesRaw[index] ?? "").trim();
    if (!priceRaw && !hoursRaw[index]) continue;
    const label =
      (labels[index] ?? "").trim() || (Number.isFinite(hours) && hours > 0 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "Rate");

    let priceCentavos = 0;
    try {
      priceCentavos = priceRaw ? parsePesoToCentavos(priceRaw) : 0;
    } catch {
      fieldErrors[`blocks.${index}.priceCentavos`] = "Enter a peso amount";
      continue;
    }

    blocks.push({
      label,
      hours,
      priceCentavos,
      active: actives[index] ?? true,
      sortOrder: index,
    });
  }

  const candidate = {
    roomTypeId: parsed.data.roomTypeId,
    name: parsed.data.name,
    kind: parsed.data.kind,
    description: parsed.data.description ?? null,
    active: parsed.data.active,
    sortOrder: 0,
    checkOutTime: parsed.data.checkOutTime ?? null,
    validFrom: parsed.data.validFrom ?? null,
    validUntil: parsed.data.validUntil ?? null,
    graceMinutes: parsed.data.graceMinutes,
    lateCheckoutHourlyCentavos: parsed.data.lateCheckoutHourly ?? null,
    blocks,
  };

  const validated = parsed.data.id
    ? ratePlanUpdateSchema.safeParse({ ...candidate, id: parsed.data.id })
    : ratePlanInputSchema.safeParse(candidate);

  if (!validated.success) {
    return { fieldErrors: { ...fieldErrors, ...formStateFromZod(validated.error).fieldErrors } };
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const plan = validated.data;

  try {
    await prisma.$transaction(async (tx) => {
      if (parsed.data.id) {
        await tx.ratePlan.update({
          where: { id: parsed.data.id },
          data: {
            roomTypeId: plan.roomTypeId,
            name: plan.name,
            kind: plan.kind,
            description: plan.description,
            active: plan.active,
            checkOutTime: plan.checkOutTime,
            validFrom: plan.validFrom,
            validUntil: plan.validUntil,
            graceMinutes: plan.graceMinutes,
            lateCheckoutHourlyCentavos: plan.lateCheckoutHourlyCentavos,
          },
        });
        for (const block of plan.blocks) {
          await tx.rateBlock.upsert({
            where: { ratePlanId_hours: { ratePlanId: parsed.data.id, hours: block.hours } },
            update: {
              label: block.label,
              priceCentavos: block.priceCentavos,
              active: block.active,
              sortOrder: block.sortOrder,
            },
            create: {
              ratePlanId: parsed.data.id,
              label: block.label,
              hours: block.hours,
              priceCentavos: block.priceCentavos,
              active: block.active,
              sortOrder: block.sortOrder,
            },
          });
        }
        await tx.rateBlock.updateMany({
          where: { ratePlanId: parsed.data.id, hours: { notIn: plan.blocks.map((block) => block.hours) } },
          data: { active: false },
        });
      } else {
        await tx.ratePlan.create({
          data: {
            roomTypeId: plan.roomTypeId,
            name: plan.name,
            kind: plan.kind,
            description: plan.description,
            active: plan.active,
            checkOutTime: plan.checkOutTime,
            validFrom: plan.validFrom,
            validUntil: plan.validUntil,
            graceMinutes: plan.graceMinutes,
            lateCheckoutHourlyCentavos: plan.lateCheckoutHourlyCentavos,
            blocks: {
              create: plan.blocks.map((block) => ({
                label: block.label,
                hours: block.hours,
                priceCentavos: block.priceCentavos,
                active: block.active,
                sortOrder: block.sortOrder,
              })),
            },
          },
        });
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Name is required").max(60),
  category: z.enum(["WATER", "SNACKS", "TOILETRIES", "OTHER"]),
  price: peso,
  active: z.boolean(),
});

export async function saveProductAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = productSchema.safeParse({
    id: text(formData, "id") || undefined,
    name: text(formData, "name"),
    category: text(formData, "category"),
    price: text(formData, "price"),
    active: checkbox(formData, "active"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const data = {
    name: parsed.data.name,
    category: parsed.data.category,
    priceCentavos: parsed.data.price,
    active: parsed.data.active,
  };

  try {
    if (parsed.data.id) {
      await prisma.product.update({ where: { id: parsed.data.id }, data });
    } else {
      await prisma.product.create({ data });
    }
  } catch (error) {
    return { formError: dbError(error) };
  }
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

const staffBaseSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  role: z.enum(["ADMIN", "FRONT_DESK"]),
  password: z.string().optional(),
  active: z.boolean(),
});

export async function saveStaffAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = staffBaseSchema.safeParse({
    id: text(formData, "id") || undefined,
    name: text(formData, "name"),
    email: text(formData, "email"),
    role: text(formData, "role"),
    password: String(formData.get("password") ?? ""),
    active: checkbox(formData, "active"),
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const password = parsed.data.password?.trim() ?? "";
  if (!parsed.data.id && password.length < 8) {
    return { fieldErrors: { password: "Use at least 8 characters." } };
  }
  if (password && password.length < 8) {
    return { fieldErrors: { password: "Use at least 8 characters." } };
  }

  try {
    if (parsed.data.id) {
      const target = await prisma.user.findUnique({ where: { id: parsed.data.id } });
      if (!target) return { formError: "That staff account no longer exists." };

      const losingAdmin = target.role === "ADMIN" && (parsed.data.role !== "ADMIN" || !parsed.data.active);
      if (losingAdmin) {
        const activeAdmins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
        if (activeAdmins <= 1) return { formError: "Keep at least one active administrator." };
      }
      if (target.id === access.user.id && (!parsed.data.active || parsed.data.role !== "ADMIN")) {
        return { formError: "You cannot deactivate or demote your own account." };
      }

      await prisma.user.update({
        where: { id: parsed.data.id },
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          role: parsed.data.role,
          active: parsed.data.active,
          ...(password ? { passwordHash: await hashPassword(password) } : {}),
        },
      });
    } else {
      await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          role: parsed.data.role,
          active: parsed.data.active,
          passwordHash: await hashPassword(password),
        },
      });
    }
  } catch (error) {
    return { formError: dbError(error) };
  }
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}
