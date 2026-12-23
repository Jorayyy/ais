"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { formatCentavos } from "@/lib/money";
import {
  balanceDue,
  pendingLateCheckout,
  quoteStay,
  summarizeFolio,
} from "@/lib/rates/engine";
import { addHours, formatPhtDateTime } from "@/lib/time";
import { createStayWithCharges, toEnginePlan } from "./stay-helpers";
import {
  actionUser,
  adminOnly,
  dbError,
  deskOnly,
  formStateFromZod,
  optionalPeso,
  optionalText,
  peso,
  text,
  type FormState,
} from "./common";

const ID_TYPES = [
  "NATIONAL_ID",
  "DRIVERS_LICENSE",
  "PASSPORT",
  "UMID",
  "PRC",
  "POSTAL_ID",
  "VOTER_ID",
  "COMPANY_ID",
  "STUDENT_ID",
  "OTHER",
] as const;

const PAYMENT_METHODS = ["CASH", "GCASH", "MAYA", "BANK_TRANSFER", "CARD"] as const;

const walkInSchema = z
  .object({
    guestFullName: z.string().trim().min(2, "Enter the guest's full name").max(120),
    guestMobile: z.string().trim().min(7, "Enter a mobile number").max(20),
    idType: z.preprocess((value) => (value === "" ? undefined : value), z.enum(ID_TYPES).optional()),
    idNumber: z.string().trim().max(40).optional(),
    plateNumber: z.string().trim().max(20).optional(),
    guestNotes: z.string().trim().max(300).optional(),
    roomId: z.string().min(1, "Choose a room"),
    ratePlanId: z.string().min(1, "Choose a rate plan"),
    rateBlockId: z.string().min(1, "Choose a rate block"),
    nights: z.coerce.number().int().min(1).max(30),
    adults: z.coerce.number().int().min(1, "At least 1 adult").max(10),
    children: z.coerce.number().int().min(0).max(10),
    extraBeds: z.coerce.number().int().min(0).max(5),
    manualRate: optionalPeso,
    overrideReason: z.string().trim().max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.manualRate !== undefined && !value.overrideReason) {
      ctx.addIssue({ code: "custom", path: ["overrideReason"], message: "A reason is required for a rate override." });
    }
  });

export async function walkInCheckInAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const parsed = walkInSchema.safeParse({
    guestFullName: text(formData, "guestFullName"),
    guestMobile: text(formData, "guestMobile"),
    idType: text(formData, "idType"),
    idNumber: optionalText(formData, "idNumber") ?? undefined,
    plateNumber: optionalText(formData, "plateNumber") ?? undefined,
    guestNotes: optionalText(formData, "guestNotes") ?? undefined,
    roomId: text(formData, "roomId"),
    ratePlanId: text(formData, "ratePlanId"),
    rateBlockId: text(formData, "rateBlockId"),
    nights: text(formData, "nights") || "1",
    adults: text(formData, "adults") || "1",
    children: text(formData, "children") || "0",
    extraBeds: text(formData, "extraBeds") || "0",
    manualRate: text(formData, "manualRate"),
    overrideReason: optionalText(formData, "overrideReason") ?? undefined,
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  if (parsed.data.manualRate !== undefined && access.user.role !== "ADMIN") {
    return { formError: "Only an administrator can override the rate." };
  }

  const [room, plan] = await Promise.all([
    prisma.room.findUnique({ where: { id: parsed.data.roomId }, include: { roomType: true } }),
    prisma.ratePlan.findUnique({ where: { id: parsed.data.ratePlanId }, include: { blocks: true } }),
  ]);
  if (!room || !room.active) return { formError: "That room is not available." };
  if (room.status !== "AVAILABLE") return { formError: `Room ${room.number} is ${room.status.toLowerCase()}.` };
  if (!plan || !plan.active) return { formError: "That rate plan is not available." };
  if (plan.roomTypeId !== room.roomTypeId) return { formError: "That rate plan does not match the room type." };

  const block = plan.blocks.find((item) => item.id === parsed.data.rateBlockId);
  if (!block || !block.active) return { formError: "That rate block is not available." };

  const checkInAt = new Date();
  const quote = quoteStay({
    plan: toEnginePlan(plan),
    block,
    checkInAt,
    nights: plan.kind === "HOURLY" ? undefined : parsed.data.nights,
    manualRateCentavos: parsed.data.manualRate,
  });

  let stayId = "";
  try {
    await prisma.$transaction(async (tx) => {
      const guest = await tx.guest.create({
        data: {
          fullName: parsed.data.guestFullName,
          mobile: parsed.data.guestMobile,
          idType: parsed.data.idType,
          idNumber: parsed.data.idNumber ?? null,
          plateNumber: parsed.data.plateNumber ?? null,
          notes: parsed.data.guestNotes ?? null,
        },
      });

      stayId = await createStayWithCharges(tx, {
        guestId: guest.id,
        roomId: room.id,
        plan: toEnginePlan(plan),
        block,
        quote,
        checkInAt,
        adults: parsed.data.adults,
        children: parsed.data.children,
        extraBeds: parsed.data.extraBeds,
        capacity: room.roomType.capacity,
        extraBedFeeCentavos: room.roomType.extraBedFeeCentavos,
        extraPersonFeeCentavos: room.roomType.extraPersonFeeCentavos,
        createdById: access.user.id,
        notes: parsed.data.guestNotes ?? null,
        overrideReason: parsed.data.overrideReason ?? null,
      });

      await tx.room.update({ where: { id: room.id }, data: { status: "OCCUPIED" } });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "WALK_IN_CHECK_IN",
    entity: "Stay",
    entityId: stayId,
    summary: `Checked in walk-in ${parsed.data.guestFullName} to Room ${room.number}`,
  });
  revalidatePath("/", "layout");
  redirect(`/stays/${stayId}`);
}

const productLineSchema = z.object({
  stayId: z.string().min(1),
  productId: z.string().min(1, "Choose an item"),
  qty: z.coerce.number().int().min(1, "At least 1").max(99),
});

export async function addProductAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const parsed = productLineSchema.safeParse({
    stayId: text(formData, "stayId"),
    productId: text(formData, "productId"),
    qty: text(formData, "qty") || "1",
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const [stay, product] = await Promise.all([
    prisma.stay.findUnique({ where: { id: parsed.data.stayId } }),
    prisma.product.findUnique({ where: { id: parsed.data.productId } }),
  ]);
  if (!stay || stay.status !== "CHECKED_IN") return { formError: "That stay is already closed." };
  if (!product || !product.active) return { formError: "That item is not available." };

  await prisma.folioItem.create({
    data: {
      stayId: stay.id,
      kind: "CONSUMABLE",
      description: product.name,
      qty: parsed.data.qty,
      unitPriceCentavos: product.priceCentavos,
      amountCentavos: product.priceCentavos * parsed.data.qty,
      productId: product.id,
      createdById: access.user.id,
    },
  });

  await logAudit({
    userId: access.user.id,
    action: "FOLIO_ADD_PRODUCT",
    entity: "Stay",
    entityId: stay.id,
    summary: `Added ${parsed.data.qty} x ${product.name} (${formatCentavos(product.priceCentavos * parsed.data.qty)})`,
  });
  revalidatePath("/", "layout");
  return {};
}

const paymentSchema = z.object({
  stayId: z.string().min(1),
  method: z.enum(PAYMENT_METHODS),
  amount: optionalPeso,
  tendered: optionalPeso,
  reference: z.string().trim().max(60).optional(),
});

export async function addPaymentAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const parsed = paymentSchema.safeParse({
    stayId: text(formData, "stayId"),
    method: text(formData, "method"),
    amount: text(formData, "amount"),
    tendered: text(formData, "tendered"),
    reference: optionalText(formData, "reference") ?? undefined,
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const stay = await prisma.stay.findUnique({
    where: { id: parsed.data.stayId },
    include: { folioItems: true, payments: true, ratePlan: true, rateBlock: true },
  });
  if (!stay) return { formError: "That stay no longer exists." };
  if (stay.status !== "CHECKED_IN") return { formError: "That stay is already checked out." };

  const { feeCentavos: pendingLateFee } = pendingLateCheckout({
    stayId: stay.id,
    expectedCheckOutAt: stay.expectedCheckOutAt,
    asOf: new Date(),
    ratePlan: stay.ratePlan,
    rateBlock: stay.rateBlock,
    folioItems: stay.folioItems,
  });
  const total = summarizeFolio(stay.folioItems).totalCentavos + pendingLateFee;
  const balance = balanceDue(total, stay.payments);
  if (balance <= 0) return { formError: "This folio is already fully paid." };

  const amount = parsed.data.amount ?? balance;
  if (amount <= 0) return { formError: "Enter the amount received." };
  if (amount > balance) {
    return { formError: `That is more than the ${formatCentavos(balance)} balance.` };
  }

  let tenderedCentavos: number | null = null;
  let changeCentavos: number | null = null;
  if (parsed.data.method === "CASH") {
    tenderedCentavos = parsed.data.tendered ?? amount;
    if (tenderedCentavos < amount) {
      return { formError: "Cash received is less than the amount to pay." };
    }
    changeCentavos = tenderedCentavos - amount;
  }

  const payment = await prisma.payment.create({
    data: {
      stayId: stay.id,
      method: parsed.data.method,
      amountCentavos: amount,
      reference: parsed.data.reference ?? null,
      tenderedCentavos,
      changeCentavos,
      receivedById: access.user.id,
    },
  });

  await logAudit({
    userId: access.user.id,
    action: "PAYMENT_ADD",
    entity: "Payment",
    entityId: payment.id,
    summary: `Received ${formatCentavos(amount)} via ${parsed.data.method}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function checkoutAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const stayId = text(formData, "stayId");
  const stay = await prisma.stay.findUnique({
    where: { id: stayId },
    include: {
      folioItems: true,
      payments: true,
      ratePlan: true,
      rateBlock: true,
      guest: true,
      room: true,
    },
  });
  if (!stay) return { formError: "That stay no longer exists." };
  if (stay.status !== "CHECKED_IN") return { formError: "That stay is already checked out." };

  const { quote: late, feeCentavos: pendingLateFee } = pendingLateCheckout({
    stayId: stay.id,
    expectedCheckOutAt: stay.expectedCheckOutAt,
    asOf: new Date(),
    ratePlan: stay.ratePlan,
    rateBlock: stay.rateBlock,
    folioItems: stay.folioItems,
  });

  const total =
    summarizeFolio(stay.folioItems).totalCentavos + pendingLateFee;
  const balance = balanceDue(total, stay.payments);
  if (balance > 0) {
    return {
      formError: `Collect ${formatCentavos(balance)} before check-out.${pendingLateFee > 0 ? " A late check-out fee was added." : ""}`,
    };
  }

  const checkedOutAt = new Date();
  try {
    await prisma.$transaction(async (tx) => {
      if (pendingLateFee > 0) {
        await tx.folioItem.create({
          data: {
            stayId: stay.id,
            kind: "LATE_CHECKOUT",
            description: `Late check-out · ${late.billableHours} ${late.billableHours === 1 ? "hour" : "hours"} past ${formatPhtDateTime(stay.expectedCheckOutAt)}`,
            qty: late.billableHours,
            unitPriceCentavos: late.hourlyRateCentavos,
            amountCentavos: pendingLateFee,
            createdById: access.user.id,
          },
        });
      }

      await tx.stay.update({
        where: { id: stay.id },
        data: { status: "CHECKED_OUT", checkedOutAt, checkedOutById: access.user.id },
      });
      await tx.roomHold.deleteMany({ where: { stayId: stay.id } });
      await tx.room.update({ where: { id: stay.roomId }, data: { status: "CLEANING" } });
      await tx.roomTask.create({
        data: {
          roomId: stay.roomId,
          stayId: stay.id,
          type: "HOUSEKEEPING",
          priority: "NORMAL",
          description: `Turn over room ${stay.room.number} after check-out`,
          createdById: access.user.id,
        },
      });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "CHECK_OUT",
    entity: "Stay",
    entityId: stay.id,
    summary: `Checked out ${stay.guest.fullName} from Room ${stay.room.number} (${stay.code})`,
  });
  revalidatePath("/", "layout");
  redirect(`/stays/${stay.id}/receipt`);
}

const extendSchema = z
  .object({
    stayId: z.string().min(1),
    rateBlockId: z.string().optional(),
    customHours: z.coerce.number().int().min(1).max(72).optional(),
    customAmount: optionalPeso,
    reason: z.string().trim().max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.rateBlockId) return;
    if (!value.customHours) {
      ctx.addIssue({ code: "custom", path: ["customHours"], message: "Choose a block or enter hours." });
    }
    if (value.customAmount === undefined) {
      ctx.addIssue({ code: "custom", path: ["customAmount"], message: "Enter a custom amount." });
    }
    if (!value.reason) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "A reason is required for a custom price." });
    }
  });

export async function extendStayAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const parsed = extendSchema.safeParse({
    stayId: text(formData, "stayId"),
    rateBlockId: text(formData, "rateBlockId") || undefined,
    customHours: text(formData, "customHours") || undefined,
    customAmount: text(formData, "customAmount"),
    reason: optionalText(formData, "reason") ?? undefined,
  });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const stay = await prisma.stay.findUnique({
    where: { id: parsed.data.stayId },
    include: { ratePlan: { include: { blocks: true } } },
  });
  if (!stay) return { formError: "That stay no longer exists." };
  if (stay.status !== "CHECKED_IN") return { formError: "That stay is already checked out." };

  let hours: number;
  let amountCentavos: number;
  let description: string;

  if (parsed.data.rateBlockId) {
    const block = stay.ratePlan.blocks.find((item) => item.id === parsed.data.rateBlockId);
    if (!block || !block.active) return { formError: "That rate block is not available." };
    hours = block.hours;
    amountCentavos = block.priceCentavos;
    description = `Extension · ${block.label}`;
  } else {
    const denied = adminOnly(access.user);
    if (denied) return denied;
    hours = parsed.data.customHours!;
    amountCentavos = parsed.data.customAmount!;
    description = `Extension · ${hours} ${hours === 1 ? "hour" : "hours"} · ${parsed.data.reason}`;
  }

  const newCheckOut = addHours(stay.expectedCheckOutAt, hours);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.stay.update({ where: { id: stay.id }, data: { expectedCheckOutAt: newCheckOut } });
      await tx.roomHold.updateMany({ where: { stayId: stay.id }, data: { endsAt: newCheckOut } });
      await tx.folioItem.create({
        data: {
          stayId: stay.id,
          kind: "EXTENSION",
          description,
          qty: 1,
          unitPriceCentavos: amountCentavos,
          amountCentavos,
          createdById: access.user.id,
        },
      });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "STAY_EXTEND",
    entity: "Stay",
    entityId: stay.id,
    summary: `Extended stay ${stay.code} by ${hours} ${hours === 1 ? "hour" : "hours"} (${formatCentavos(amountCentavos)})`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function setLateCheckoutAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = z
    .object({
      stayId: z.string().min(1),
      amount: peso,
      reason: z.string().trim().min(3, "Enter a reason").max(200),
    })
    .safeParse({
      stayId: text(formData, "stayId"),
      amount: text(formData, "amount"),
      reason: text(formData, "reason"),
    });
  if (!parsed.success) return formStateFromZod(parsed.error);

  const stay = await prisma.stay.findUnique({ where: { id: parsed.data.stayId } });
  if (!stay || stay.status !== "CHECKED_IN") return { formError: "That stay is already checked out." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.folioItem.updateMany({
        where: { stayId: stay.id, kind: "LATE_CHECKOUT", voidedAt: null },
        data: { voidedAt: new Date(), voidedById: access.user.id },
      });
      await tx.folioItem.create({
        data: {
          stayId: stay.id,
          kind: "LATE_CHECKOUT",
          description: `Late check-out · ${parsed.data.reason}`,
          qty: 1,
          unitPriceCentavos: parsed.data.amount,
          amountCentavos: parsed.data.amount,
          createdById: access.user.id,
        },
      });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "LATE_CHECKOUT_SET",
    entity: "Stay",
    entityId: stay.id,
    summary: `Set late check-out fee ${formatCentavos(parsed.data.amount)}: ${parsed.data.reason}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function addDiscountAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const parsed = z
    .object({
      stayId: z.string().min(1),
      amount: peso,
      reason: z.string().trim().min(3, "Enter a reason").max(200),
    })
    .safeParse({
      stayId: text(formData, "stayId"),
      amount: text(formData, "amount"),
      reason: text(formData, "reason"),
    });
  if (!parsed.success) return formStateFromZod(parsed.error);
  if (parsed.data.amount <= 0) return { fieldErrors: { amount: "Enter an amount above zero." } };

  const stay = await prisma.stay.findUnique({ where: { id: parsed.data.stayId } });
  if (!stay || stay.status !== "CHECKED_IN") return { formError: "That stay is already checked out." };

  await prisma.folioItem.create({
    data: {
      stayId: stay.id,
      kind: "DISCOUNT",
      description: `Discount · ${parsed.data.reason}`,
      qty: 1,
      unitPriceCentavos: parsed.data.amount,
      amountCentavos: -parsed.data.amount,
      createdById: access.user.id,
    },
  });

  await logAudit({
    userId: access.user.id,
    action: "DISCOUNT_ADD",
    entity: "Stay",
    entityId: stay.id,
    summary: `Added discount ${formatCentavos(parsed.data.amount)}: ${parsed.data.reason}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function voidFolioItemAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const itemId = text(formData, "itemId");
  const item = await prisma.folioItem.findUnique({ where: { id: itemId } });
  if (!item) return { formError: "That charge no longer exists." };
  if (item.voidedAt) return { formError: "That charge is already voided." };

  await prisma.folioItem.update({
    where: { id: itemId },
    data: { voidedAt: new Date(), voidedById: access.user.id },
  });
  await logAudit({
    userId: access.user.id,
    action: "FOLIO_VOID",
    entity: "FolioItem",
    entityId: item.id,
    summary: `Voided folio item: ${item.description} (${formatCentavos(item.amountCentavos)})`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function voidPaymentAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = adminOnly(access.user);
  if (denied) return denied;

  const paymentId = text(formData, "paymentId");
  const reason = z.string().trim().min(3, "Enter a reason").max(200).safeParse(text(formData, "reason"));
  if (!reason.success) return formStateFromZod(reason.error);

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { formError: "That payment no longer exists." };
  if (payment.voidedAt) return { formError: "That payment is already voided." };

  await prisma.payment.update({
    where: { id: paymentId },
    data: { voidedAt: new Date(), voidedById: access.user.id, voidReason: reason.data },
  });
  await logAudit({
    userId: access.user.id,
    action: "PAYMENT_VOID",
    entity: "Payment",
    entityId: payment.id,
    summary: `Voided ${formatCentavos(payment.amountCentavos)} ${payment.method} payment: ${reason.data}`,
  });
  revalidatePath("/", "layout");
  return {};
}
