import type { Prisma } from "@/generated/prisma/client";
import { bookingCode } from "@/lib/actions/common";
import type { EngineBlock, EnginePlan } from "@/lib/rates/engine";
import type { RateQuote } from "@/lib/rates/types";

export interface PlanWithBlocks {
  id: string;
  name: string;
  kind: "HOURLY" | "OVERNIGHT" | "PROMO";
  checkOutTime: string | null;
  lateCheckoutHourlyCentavos: number | null;
  graceMinutes: number;
  blocks: { id: string; label: string; hours: number; priceCentavos: number; active: boolean }[];
}

export function toEnginePlan(plan: PlanWithBlocks): EnginePlan {
  return {
    id: plan.id,
    name: plan.name,
    kind: plan.kind,
    checkOutTime: plan.checkOutTime,
    lateCheckoutHourlyCentavos: plan.lateCheckoutHourlyCentavos,
    graceMinutes: plan.graceMinutes,
    blocks: plan.blocks.map((block) => ({
      id: block.id,
      label: block.label,
      hours: block.hours,
      priceCentavos: block.priceCentavos,
    })),
  };
}

export interface CreateStayInput {
  guestId: string;
  roomId: string;
  plan: EnginePlan;
  block: EngineBlock;
  quote: RateQuote;
  checkInAt: Date;
  adults: number;
  children: number;
  extraBeds: number;
  capacity: number;
  extraBedFeeCentavos: number;
  extraPersonFeeCentavos: number;
  createdById: string;
  notes?: string | null;
  overrideReason?: string | null;
  reservationId?: string | null;
  reservationHoldId?: string | null;
}

export async function createStayWithCharges(
  tx: Prisma.TransactionClient,
  input: CreateStayInput,
): Promise<string> {
  const stay = await tx.stay.create({
    data: {
      code: bookingCode("STY"),
      reservationId: input.reservationId ?? null,
      guestId: input.guestId,
      roomId: input.roomId,
      ratePlanId: input.plan.id,
      rateBlockId: input.block.id,
      checkInAt: input.checkInAt,
      expectedCheckOutAt: input.quote.expectedCheckOutAt,
      adults: input.adults,
      children: input.children,
      extraBeds: input.extraBeds,
      rateSource: input.quote.rateSource,
      baseRateCentavos: input.quote.unitPriceCentavos,
      standardRateCentavos:
        input.quote.rateSource === "MANUAL_OVERRIDE" ? input.quote.standardChargeCentavos / input.quote.quantity : null,
      overrideReason: input.quote.rateSource === "MANUAL_OVERRIDE" ? (input.overrideReason ?? null) : null,
      notes: input.notes ?? null,
      createdById: input.createdById,
    },
  });

  const hold = {
    startsAt: input.checkInAt,
    endsAt: input.quote.expectedCheckOutAt,
  };
  if (input.reservationHoldId) {
    await tx.roomHold.update({
      where: { id: input.reservationHoldId },
      data: { ...hold, stayId: stay.id, reservationId: null },
    });
  } else {
    await tx.roomHold.create({ data: { ...hold, roomId: input.roomId, stayId: stay.id } });
  }

  await tx.folioItem.create({
    data: {
      stayId: stay.id,
      kind: "ROOM_CHARGE",
      description: `${input.plan.name} · ${input.block.label}${input.quote.quantity > 1 ? ` × ${input.quote.quantity}` : ""}`,
      qty: input.quote.quantity,
      unitPriceCentavos: input.quote.unitPriceCentavos,
      amountCentavos: input.quote.chargeCentavos,
      createdById: input.createdById,
    },
  });

  if (input.extraBeds > 0 && input.extraBedFeeCentavos > 0) {
    await tx.folioItem.create({
      data: {
        stayId: stay.id,
        kind: "EXTRA_BED",
        description: `Extra bed × ${input.extraBeds}`,
        qty: input.extraBeds,
        unitPriceCentavos: input.extraBedFeeCentavos,
        amountCentavos: input.extraBedFeeCentavos * input.extraBeds,
        createdById: input.createdById,
      },
    });
  }

  const extraGuests = input.adults + input.children - input.capacity;
  if (extraGuests > 0 && input.extraPersonFeeCentavos > 0) {
    await tx.folioItem.create({
      data: {
        stayId: stay.id,
        kind: "EXTRA_PERSON",
        description: `Extra person × ${extraGuests}`,
        qty: extraGuests,
        unitPriceCentavos: input.extraPersonFeeCentavos,
        amountCentavos: input.extraPersonFeeCentavos * extraGuests,
        createdById: input.createdById,
      },
    });
  }

  return stay.id;
}
