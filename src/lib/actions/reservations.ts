"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { dateTimeInputSchema } from "@/lib/rates/schema";
import { quoteStay } from "@/lib/rates/engine";
import { phtDateKey } from "@/lib/time";
import { createStayWithCharges, toEnginePlan } from "./stay-helpers";
import {
  actionUser,
  dbError,
  deskOnly,
  formStateFromZod,
  optionalPeso,
  optionalText,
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

const reservationSchema = z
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
    checkInAt: dateTimeInputSchema,
    nights: z.coerce.number().int().min(1, "At least 1 night").max(30, "Use a shorter stay"),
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

export async function createReservationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const parsed = reservationSchema.safeParse({
    guestFullName: text(formData, "guestFullName"),
    guestMobile: text(formData, "guestMobile"),
    idType: text(formData, "idType"),
    idNumber: optionalText(formData, "idNumber") ?? undefined,
    plateNumber: optionalText(formData, "plateNumber") ?? undefined,
    guestNotes: optionalText(formData, "guestNotes") ?? undefined,
    roomId: text(formData, "roomId"),
    ratePlanId: text(formData, "ratePlanId"),
    rateBlockId: text(formData, "rateBlockId"),
    checkInAt: text(formData, "checkInAt"),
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
  if (!plan || !plan.active) return { formError: "That rate plan is not available." };
  if (plan.roomTypeId !== room.roomTypeId) return { formError: "That rate plan does not match the room type." };

  const block = plan.blocks.find((item) => item.id === parsed.data.rateBlockId);
  if (!block || !block.active) return { formError: "That rate block is not available." };

  if (plan.kind === "PROMO") {
    const checkIn = parsed.data.checkInAt.getTime();
    if (plan.validFrom && checkIn < plan.validFrom.getTime()) {
      return { formError: "That promo is not valid yet." };
    }
    if (plan.validUntil && checkIn > plan.validUntil.getTime()) {
      return { formError: "That promo has already ended." };
    }
  }

  const quote = quoteStay({
    plan: toEnginePlan(plan),
    block,
    checkInAt: parsed.data.checkInAt,
    nights: plan.kind === "HOURLY" ? undefined : parsed.data.nights,
    manualRateCentavos: parsed.data.manualRate,
  });

  let createdId = "";
  let createdCode = "";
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

      const reservation = await tx.reservation.create({
        data: {
          code: `RSV-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
            .toString(36)
            .slice(2, 6)
            .toUpperCase()}`,
          guestId: guest.id,
          roomId: room.id,
          ratePlanId: plan.id,
          rateBlockId: block.id,
          plannedCheckInAt: quote.checkInAt,
          plannedCheckOutAt: quote.expectedCheckOutAt,
          adults: parsed.data.adults,
          children: parsed.data.children,
          extraBeds: parsed.data.extraBeds,
          rateSource: quote.rateSource,
          baseRateCentavos: quote.unitPriceCentavos,
          standardRateCentavos:
            quote.rateSource === "MANUAL_OVERRIDE" ? quote.standardChargeCentavos / quote.quantity : null,
          overrideReason: quote.rateSource === "MANUAL_OVERRIDE" ? (parsed.data.overrideReason ?? null) : null,
          overriddenById: quote.rateSource === "MANUAL_OVERRIDE" ? access.user.id : null,
          notes: parsed.data.guestNotes ?? null,
          createdById: access.user.id,
        },
      });

      await tx.roomHold.create({
        data: {
          roomId: room.id,
          reservationId: reservation.id,
          startsAt: quote.checkInAt,
          endsAt: quote.expectedCheckOutAt,
        },
      });
      createdId = reservation.id;
      createdCode = reservation.code;

      if (room.status === "AVAILABLE" && phtDateKey(quote.checkInAt) === phtDateKey(new Date())) {
        await tx.room.update({ where: { id: room.id }, data: { status: "RESERVED" } });
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "RESERVATION_CREATE",
    entity: "Reservation",
    entityId: createdId,
    summary: `Reserved Room ${room.number} for ${parsed.data.guestFullName} (${createdCode})`,
  });
  revalidatePath("/", "layout");
  redirect("/reservations");
}

export async function cancelReservationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const id = text(formData, "id");
  const reason = optionalText(formData, "reason");
  if (!id) return { formError: "Missing reservation." };

  const reservation = await prisma.reservation.findUnique({ where: { id } });
  if (!reservation) return { formError: "That reservation no longer exists." };
  if (reservation.status !== "RESERVED") return { formError: "Only an active reservation can be cancelled." };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.reservation.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
      });
      await tx.roomHold.deleteMany({ where: { reservationId: id } });

      if (reservation.status === "RESERVED") {
        const dueToday = await tx.reservation.count({
          where: {
            roomId: reservation.roomId,
            status: "RESERVED",
            plannedCheckInAt: {
              gte: new Date(`${phtDateKey(new Date())}T00:00:00+08:00`),
              lt: new Date(`${phtDateKey(new Date())}T23:59:59.999+08:00`),
            },
          },
        });
        const room = await tx.room.findUnique({ where: { id: reservation.roomId } });
        if (room?.status === "RESERVED" && dueToday === 0) {
          await tx.room.update({ where: { id: reservation.roomId }, data: { status: "AVAILABLE" } });
        }
      }
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "RESERVATION_CANCEL",
    entity: "Reservation",
    entityId: reservation.id,
    summary: `Cancelled reservation ${reservation.code}${reason ? `: ${reason}` : ""}`,
  });
  revalidatePath("/", "layout");
  return {};
}

export async function checkInReservationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const access = await actionUser();
  if ("state" in access) return access.state;
  const denied = deskOnly(access.user);
  if (denied) return denied;

  const id = text(formData, "id");
  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: {
      guest: true,
      room: { include: { roomType: true } },
      ratePlan: { include: { blocks: true } },
      rateBlock: true,
      hold: true,
    },
  });
  if (!reservation) return { formError: "That reservation no longer exists." };
  if (reservation.status !== "RESERVED") return { formError: "That reservation is not waiting for check-in." };
  if (!reservation.rateBlock) return { formError: "That reservation has no rate block." };
  if (reservation.room.status === "MAINTENANCE") return { formError: "That room is under maintenance." };

  const checkInAt = new Date();
  const nights =
    reservation.ratePlan.kind === "HOURLY"
      ? undefined
      : Math.max(
          1,
          Math.round(
            (reservation.plannedCheckOutAt.getTime() - reservation.plannedCheckInAt.getTime()) / 86_400_000,
          ),
        );

  const quote = quoteStay({
    plan: toEnginePlan(reservation.ratePlan),
    block: reservation.rateBlock,
    checkInAt,
    nights,
    manualRateCentavos:
      reservation.rateSource === "MANUAL_OVERRIDE" ? reservation.baseRateCentavos : undefined,
  });

  let stayId = "";
  try {
    await prisma.$transaction(async (tx) => {
      stayId = await createStayWithCharges(tx, {
        guestId: reservation.guestId,
        roomId: reservation.roomId,
        plan: toEnginePlan(reservation.ratePlan),
        block: reservation.rateBlock!,
        quote,
        checkInAt,
        adults: reservation.adults,
        children: reservation.children,
        extraBeds: reservation.extraBeds,
        capacity: reservation.room.roomType.capacity,
        extraBedFeeCentavos: reservation.room.roomType.extraBedFeeCentavos,
        extraPersonFeeCentavos: reservation.room.roomType.extraPersonFeeCentavos,
        createdById: access.user.id,
        notes: reservation.notes,
        overrideReason: reservation.overrideReason,
        reservationId: reservation.id,
        reservationHoldId: reservation.hold?.id ?? null,
      });

      await tx.reservation.update({
        where: { id: reservation.id },
        data: { status: "FULFILLED", fulfilledAt: checkInAt },
      });
      await tx.room.update({ where: { id: reservation.roomId }, data: { status: "OCCUPIED" } });
    });
  } catch (error) {
    return { formError: dbError(error) };
  }

  await logAudit({
    userId: access.user.id,
    action: "RESERVATION_CHECK_IN",
    entity: "Stay",
    entityId: stayId,
    summary: `Checked in ${reservation.guest.fullName} to Room ${reservation.room.number} (${reservation.code})`,
  });
  revalidatePath("/", "layout");
  redirect(`/stays/${stayId}`);
}
