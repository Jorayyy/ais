import type { RatePlanKindValue, RateSourceValue } from "./schema";

export interface RateQuote {
  ratePlanId: string;
  ratePlanName: string;
  ratePlanKind: RatePlanKindValue;
  rateBlockId: string | null;
  rateBlockLabel: string | null;
  checkInAt: Date;
  expectedCheckOutAt: Date;
  quantity: number;
  unitPriceCentavos: number;
  standardChargeCentavos: number;
  chargeCentavos: number;
  rateSource: RateSourceValue;
}

export interface LateCheckoutQuote {
  stayId: string;
  expectedCheckOutAt: Date;
  asOf: Date;
  graceMinutes: number;
  lateMinutes: number;
  billableHours: number;
  hourlyRateCentavos: number;
  feeCentavos: number;
}

export interface OverstayAlert {
  stayId: string;
  stayCode: string;
  guestName: string;
  roomNumber: string;
  expectedCheckOutAt: Date;
  minutesOverdue: number;
  withinGrace: boolean;
  billableHours: number;
  estimatedFeeCentavos: number;
}
