import assert from "node:assert/strict";
import test from "node:test";
import { formatCentavos, parsePesoToCentavos } from "./money";
import { nextTimeOfDayAfter, phtDateKey, phtDateTime, phtDayRange } from "./time";
import { ratePlanInputSchema, rateQuoteInputSchema, stayExtensionInputSchema } from "./rates/schema";
import { loginSchema } from "./auth/login-schema";

test("peso input parses to exact centavos", () => {
  assert.equal(parsePesoToCentavos("1,250.50"), 125050);
  assert.equal(parsePesoToCentavos("₱999"), 99900);
  assert.equal(parsePesoToCentavos(1250.5), 125050);
  assert.equal(parsePesoToCentavos("0.05"), 5);
  assert.throws(() => parsePesoToCentavos("1.005"));
  assert.throws(() => parsePesoToCentavos("abc"));
  assert.equal(formatCentavos(125050), "₱1,250.50");
});

test("PHT helpers convert to and from Manila time", () => {
  assert.equal(phtDateTime("2026-12-21", "14:30").toISOString(), "2026-12-21T06:30:00.000Z");
  assert.equal(phtDateKey(new Date("2026-12-21T16:30:00.000Z")), "2026-12-22");
  assert.equal(phtDayRange("2026-12-21").start.toISOString(), "2026-12-20T16:00:00.000Z");
  assert.equal(phtDayRange("2026-12-21").end.toISOString(), "2026-12-21T16:00:00.000Z");
});

test("fixed check-out time picks same day when still ahead, next day otherwise", () => {
  const morning = new Date("2026-12-21T02:00:00.000Z");
  assert.equal(nextTimeOfDayAfter(morning, "12:00").toISOString(), "2026-12-21T04:00:00.000Z");
  const afternoon = new Date("2026-12-21T06:30:00.000Z");
  assert.equal(nextTimeOfDayAfter(afternoon, "12:00").toISOString(), "2026-12-22T04:00:00.000Z");
  const exactlyNoon = new Date("2026-12-21T04:00:00.000Z");
  assert.equal(nextTimeOfDayAfter(exactlyNoon, "12:00").toISOString(), "2026-12-22T04:00:00.000Z");
});

function hourlyPlan(overrides: Record<string, unknown> = {}) {
  return {
    roomTypeId: "rt1",
    name: "Short Time",
    kind: "HOURLY",
    blocks: [
      { label: "3 Hours", hours: 3, priceCentavos: 35000 },
      { label: "6 Hours", hours: 6, priceCentavos: 55000 },
    ],
    ...overrides,
  };
}

test("hourly rate plan accepts valid blocks and rejects fixed check-out and 24h blocks", () => {
  assert.equal(ratePlanInputSchema.safeParse(hourlyPlan()).success, true);
  assert.equal(ratePlanInputSchema.safeParse(hourlyPlan({ checkOutTime: "12:00" })).success, false);
  assert.equal(
    ratePlanInputSchema.safeParse(
      hourlyPlan({ blocks: [{ label: "24 Hours", hours: 24, priceCentavos: 90000 }] }),
    ).success,
    false,
  );
  assert.equal(
    ratePlanInputSchema.safeParse(
      hourlyPlan({
        blocks: [
          { label: "A", hours: 3, priceCentavos: 35000 },
          { label: "B", hours: 3, priceCentavos: 40000 },
        ],
      }),
    ).success,
    false,
  );
  assert.equal(ratePlanInputSchema.safeParse(hourlyPlan({ blocks: [] })).success, false);
});

test("promo plans require a valid window and overnight plans accept a fixed check-out", () => {
  const promo = hourlyPlan({ kind: "PROMO" });
  assert.equal(ratePlanInputSchema.safeParse(promo).success, false);
  assert.equal(
    ratePlanInputSchema.safeParse({
      ...promo,
      validFrom: "2026-12-01T00:00",
      validUntil: "2026-12-31T23:59",
    }).success,
    true,
  );
  assert.equal(
    ratePlanInputSchema.safeParse({
      ...promo,
      validFrom: "2026-12-31T00:00",
      validUntil: "2026-12-01T00:00",
    }).success,
    false,
  );
  assert.equal(
    ratePlanInputSchema.safeParse({
      roomTypeId: "rt1",
      name: "Overnight",
      kind: "OVERNIGHT",
      checkOutTime: "12:00",
      blocks: [{ label: "Overnight", hours: 24, priceCentavos: 129900 }],
    }).success,
    true,
  );
});

test("quote input parses PHT local time and requires a reason for manual overrides", () => {
  const parsed = rateQuoteInputSchema.safeParse({
    roomId: "r1",
    ratePlanId: "p1",
    rateBlockId: "b1",
    checkInAt: "2026-12-21T14:00",
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.checkInAt.toISOString(), "2026-12-21T06:00:00.000Z");
  }

  const override = {
    roomId: "r1",
    ratePlanId: "p1",
    rateBlockId: "b1",
    checkInAt: "2026-12-21T14:00",
    manualRateCentavos: 99900,
  };
  assert.equal(rateQuoteInputSchema.safeParse(override).success, false);
  assert.equal(
    rateQuoteInputSchema.safeParse({ ...override, overrideReason: "Senior citizen discount" }).success,
    true,
  );
  assert.equal(
    rateQuoteInputSchema.safeParse({
      ...override,
      overrideReason: "Late arrival",
      checkOutAt: "2026-12-21T13:00",
    }).success,
    false,
  );
});

test("login schema normalizes email and reports missing fields", () => {
  const ok = loginSchema.safeParse({ email: "  Admin@AISHotel.ph ", password: "secret" });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.email, "admin@aishotel.ph");

  const missing = loginSchema.safeParse({ email: "", password: "" });
  assert.equal(missing.success, false);
  if (!missing.success) {
    assert.deepEqual(
      missing.error.issues.map((issue) => issue.path[0]),
      ["email", "password"],
    );
  }

  assert.equal(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success, false);
});

test("stay extension accepts a rate block or a priced custom extension, not both", () => {
  assert.equal(stayExtensionInputSchema.safeParse({ stayId: "s1", rateBlockId: "b3" }).success, true);
  assert.equal(
    stayExtensionInputSchema.safeParse({
      stayId: "s1",
      hours: 2,
      amountCentavos: 20000,
      overrideReason: "Approved by manager",
    }).success,
    true,
  );
  assert.equal(stayExtensionInputSchema.safeParse({ stayId: "s1", hours: 2 }).success, false);
  assert.equal(
    stayExtensionInputSchema.safeParse({ stayId: "s1", hours: 2, amountCentavos: 20000 }).success,
    false,
  );
  assert.equal(
    stayExtensionInputSchema.safeParse({ stayId: "s1", rateBlockId: "b3", hours: 2 }).success,
    false,
  );
});
