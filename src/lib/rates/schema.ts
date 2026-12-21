import { z } from "zod";

export const RATE_PLAN_KINDS = ["HOURLY", "OVERNIGHT", "PROMO"] as const;
export const RATE_SOURCES = ["PLAN_BLOCK", "MANUAL_OVERRIDE"] as const;

export type RatePlanKindValue = (typeof RATE_PLAN_KINDS)[number];
export type RateSourceValue = (typeof RATE_SOURCES)[number];

export const MAX_RATE_CENTAVOS = 10_000_000;
export const MAX_HOURLY_BLOCK_HOURS = 23;

const idSchema = z.string().trim().min(1, "Required");
const timeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:mm");
const phtLocalDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const centavosSchema = z
  .number()
  .int("Use whole centavos")
  .min(0, "Amount cannot be negative")
  .max(MAX_RATE_CENTAVOS, "Amount is too large");

export const dateTimeInputSchema = z
  .union([z.iso.datetime({ offset: true }), z.string().regex(phtLocalDateTimePattern, "Use YYYY-MM-DDTHH:mm")])
  .transform((value) => new Date(value.length === 16 ? `${value}:00+08:00` : value))
  .refine((date) => !Number.isNaN(date.getTime()), "Invalid date and time");

export const rateBlockInputSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(40),
  hours: z.number().int().min(1, "At least 1 hour").max(24 * 30, "Too many hours"),
  priceCentavos: centavosSchema,
  sortOrder: z.number().int().min(0).max(999).default(0),
  active: z.boolean().default(true),
});

const ratePlanFieldsSchema = z.object({
  roomTypeId: idSchema,
  name: z.string().trim().min(1, "Name is required").max(60),
  kind: z.enum(RATE_PLAN_KINDS),
  description: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((value) => (value ? value : null)),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
  checkOutTime: timeOfDaySchema
    .nullish()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  validFrom: dateTimeInputSchema.nullish(),
  validUntil: dateTimeInputSchema.nullish(),
  graceMinutes: z.number().int().min(0).max(240).default(15),
  lateCheckoutHourlyCentavos: centavosSchema.nullish(),
  blocks: z.array(rateBlockInputSchema).min(1, "At least one rate block is required").max(12, "Too many rate blocks"),
});

type RatePlanFields = z.infer<typeof ratePlanFieldsSchema>;

function validateRatePlan(plan: RatePlanFields, ctx: z.RefinementCtx) {
  const seenHours = new Set<number>();
  plan.blocks.forEach((block, index) => {
    if (seenHours.has(block.hours)) {
      ctx.addIssue({
        code: "custom",
        path: ["blocks", index, "hours"],
        message: "Each block must use a different number of hours.",
      });
    }
    seenHours.add(block.hours);
  });

  if (plan.kind === "HOURLY") {
    if (plan.checkOutTime) {
      ctx.addIssue({
        code: "custom",
        path: ["checkOutTime"],
        message: "Hourly plans use block hours, not a fixed check-out time.",
      });
    }
    plan.blocks.forEach((block, index) => {
      if (block.hours > MAX_HOURLY_BLOCK_HOURS) {
        ctx.addIssue({
          code: "custom",
          path: ["blocks", index, "hours"],
          message: `Hourly blocks must be ${MAX_HOURLY_BLOCK_HOURS} hours or less.`,
        });
      }
    });
  }

  if (plan.kind === "PROMO" && !plan.validFrom && !plan.validUntil) {
    ctx.addIssue({
      code: "custom",
      path: ["validFrom"],
      message: "Promo plans need a validity window.",
    });
  }

  if (plan.validFrom && plan.validUntil && plan.validUntil.getTime() <= plan.validFrom.getTime()) {
    ctx.addIssue({
      code: "custom",
      path: ["validUntil"],
      message: "Valid until must be after valid from.",
    });
  }
}

export const ratePlanInputSchema = ratePlanFieldsSchema.superRefine(validateRatePlan);

export const ratePlanUpdateSchema = ratePlanFieldsSchema
  .extend({ id: idSchema })
  .superRefine(validateRatePlan);

export const manualRateOverrideSchema = z.object({
  baseRateCentavos: centavosSchema,
  reason: z.string().trim().min(3, "Override reason is required").max(200),
});

export const rateQuoteInputSchema = z
  .object({
    roomId: idSchema,
    ratePlanId: idSchema,
    rateBlockId: idSchema,
    checkInAt: dateTimeInputSchema,
    checkOutAt: dateTimeInputSchema.optional(),
    manualRateCentavos: centavosSchema.optional(),
    overrideReason: z.string().trim().min(3).max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.checkOutAt && value.checkOutAt.getTime() <= value.checkInAt.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["checkOutAt"],
        message: "Check-out must be after check-in.",
      });
    }
    if (value.manualRateCentavos !== undefined && !value.overrideReason) {
      ctx.addIssue({
        code: "custom",
        path: ["overrideReason"],
        message: "A reason is required for a manual rate override.",
      });
    }
  });

export const stayExtensionInputSchema = z
  .object({
    stayId: idSchema,
    rateBlockId: idSchema.optional(),
    hours: z.number().int().min(1, "At least 1 hour").max(72, "Use a new stay for longer extensions").optional(),
    amountCentavos: centavosSchema.optional(),
    overrideReason: z.string().trim().min(3).max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.rateBlockId) {
      if (value.hours !== undefined || value.amountCentavos !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["rateBlockId"],
          message: "Use either a rate block or a custom extension, not both.",
        });
      }
      return;
    }
    if (value.hours === undefined) {
      ctx.addIssue({ code: "custom", path: ["hours"], message: "Custom extensions need hours." });
    }
    if (value.amountCentavos === undefined) {
      ctx.addIssue({ code: "custom", path: ["amountCentavos"], message: "Custom extensions need an amount." });
    }
    if (value.amountCentavos !== undefined && !value.overrideReason) {
      ctx.addIssue({
        code: "custom",
        path: ["overrideReason"],
        message: "A reason is required for a custom extension price.",
      });
    }
  });

export const lateCheckoutOverrideSchema = z.object({
  stayId: idSchema,
  amountCentavos: centavosSchema,
  reason: z.string().trim().min(3, "Override reason is required").max(200),
});

export type RateBlockInput = z.infer<typeof rateBlockInputSchema>;
export type RatePlanInput = z.infer<typeof ratePlanInputSchema>;
export type RatePlanUpdateInput = z.infer<typeof ratePlanUpdateSchema>;
export type ManualRateOverrideInput = z.infer<typeof manualRateOverrideSchema>;
export type RateQuoteInput = z.infer<typeof rateQuoteInputSchema>;
export type StayExtensionInput = z.infer<typeof stayExtensionInputSchema>;
export type LateCheckoutOverrideInput = z.infer<typeof lateCheckoutOverrideSchema>;
