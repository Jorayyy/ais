import { addDays, addHours, nextTimeOfDayAfter } from "@/lib/time";
import type { LateCheckoutQuote, RateQuote } from "./types";

export type PlanKind = "HOURLY" | "OVERNIGHT" | "PROMO";

export interface EngineBlock {
  id: string;
  label: string;
  hours: number;
  priceCentavos: number;
}

export interface EnginePlan {
  id: string;
  name: string;
  kind: PlanKind;
  checkOutTime: string | null;
  lateCheckoutHourlyCentavos: number | null;
  graceMinutes: number;
  blocks: EngineBlock[];
}

export function computeExpectedCheckOut(
  plan: Pick<EnginePlan, "kind" | "checkOutTime">,
  blockHours: number,
  checkInAt: Date,
): Date {
  if (plan.kind !== "HOURLY" && plan.checkOutTime) {
    return nextTimeOfDayAfter(checkInAt, plan.checkOutTime);
  }
  return addHours(checkInAt, blockHours);
}

export interface QuoteStayInput {
  plan: EnginePlan;
  block: EngineBlock;
  checkInAt: Date;
  nights?: number;
  manualRateCentavos?: number;
}

export function quoteStay(input: QuoteStayInput): RateQuote {
  const quantity = input.plan.kind === "HOURLY" ? 1 : Math.max(1, Math.trunc(input.nights ?? 1));
  const firstCheckOut = computeExpectedCheckOut(input.plan, input.block.hours, input.checkInAt);
  const expectedCheckOutAt = quantity > 1 ? addDays(firstCheckOut, quantity - 1) : firstCheckOut;
  const unitPriceCentavos = input.manualRateCentavos ?? input.block.priceCentavos;
  const standardChargeCentavos = input.block.priceCentavos * quantity;
  const chargeCentavos = unitPriceCentavos * quantity;

  return {
    ratePlanId: input.plan.id,
    ratePlanName: input.plan.name,
    ratePlanKind: input.plan.kind,
    rateBlockId: input.block.id,
    rateBlockLabel: input.block.label,
    checkInAt: input.checkInAt,
    expectedCheckOutAt,
    quantity,
    unitPriceCentavos,
    standardChargeCentavos,
    chargeCentavos,
    rateSource: input.manualRateCentavos === undefined ? "PLAN_BLOCK" : "MANUAL_OVERRIDE",
  };
}

export function planHourlyRate(
  plan: Pick<EnginePlan, "lateCheckoutHourlyCentavos">,
  blockPriceCentavos: number,
  blockHours: number,
): number {
  if (plan.lateCheckoutHourlyCentavos !== null) return plan.lateCheckoutHourlyCentavos;
  return Math.ceil(blockPriceCentavos / Math.max(1, blockHours));
}

export interface LateCheckoutInput {
  stayId: string;
  expectedCheckOutAt: Date;
  asOf: Date;
  graceMinutes: number;
  hourlyRateCentavos: number;
}

export function lateCheckoutQuote(input: LateCheckoutInput): LateCheckoutQuote {
  const lateMinutes = Math.max(
    0,
    Math.floor((input.asOf.getTime() - input.expectedCheckOutAt.getTime()) / 60_000),
  );
  const billableHours =
    lateMinutes <= input.graceMinutes ? 0 : Math.ceil((lateMinutes - input.graceMinutes) / 60);

  return {
    stayId: input.stayId,
    expectedCheckOutAt: input.expectedCheckOutAt,
    asOf: input.asOf,
    graceMinutes: input.graceMinutes,
    lateMinutes,
    billableHours,
    hourlyRateCentavos: input.hourlyRateCentavos,
    feeCentavos: billableHours * input.hourlyRateCentavos,
  };
}

export interface PendingLateCheckoutInput {
  stayId: string;
  expectedCheckOutAt: Date;
  asOf: Date;
  ratePlan: Pick<EnginePlan, "graceMinutes" | "lateCheckoutHourlyCentavos">;
  rateBlock: { priceCentavos: number; hours: number } | null;
  folioItems: { kind: string; voidedAt?: Date | null }[];
}

export function pendingLateCheckout(input: PendingLateCheckoutInput): {
  quote: LateCheckoutQuote;
  feeCentavos: number;
} {
  const quote = lateCheckoutQuote({
    stayId: input.stayId,
    expectedCheckOutAt: input.expectedCheckOutAt,
    asOf: input.asOf,
    graceMinutes: input.ratePlan.graceMinutes,
    hourlyRateCentavos: planHourlyRate(
      input.ratePlan,
      input.rateBlock?.priceCentavos ?? 0,
      input.rateBlock?.hours ?? 24,
    ),
  });
  const hasLateCharge = input.folioItems.some((item) => item.kind === "LATE_CHECKOUT" && !item.voidedAt);
  return { quote, feeCentavos: hasLateCharge ? 0 : quote.feeCentavos };
}

export interface FolioLine {
  amountCentavos: number;
  voidedAt?: Date | null;
}

export interface FolioSummary {
  chargesCentavos: number;
  discountsCentavos: number;
  totalCentavos: number;
}

export function summarizeFolio(lines: FolioLine[]): FolioSummary {
  let charges = 0;
  let discounts = 0;
  for (const line of lines) {
    if (line.voidedAt) continue;
    if (line.amountCentavos >= 0) charges += line.amountCentavos;
    else discounts += -line.amountCentavos;
  }
  return { chargesCentavos: charges, discountsCentavos: discounts, totalCentavos: charges - discounts };
}

export function balanceDue(totalCentavos: number, payments: { amountCentavos: number; voidedAt?: Date | null }[]): number {
  const paid = payments.reduce((sum, payment) => (payment.voidedAt ? sum : sum + payment.amountCentavos), 0);
  return totalCentavos - paid;
}
