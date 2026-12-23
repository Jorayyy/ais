import assert from "node:assert/strict";
import test from "node:test";
import {
  balanceDue,
  computeExpectedCheckOut,
  lateCheckoutQuote,
  pendingLateCheckout,
  planHourlyRate,
  quoteStay,
  summarizeFolio,
  type EnginePlan,
} from "./engine";

function plan(overrides: Partial<EnginePlan> = {}): EnginePlan {
  return {
    id: "p1",
    name: "Overnight",
    kind: "OVERNIGHT",
    checkOutTime: "12:00",
    lateCheckoutHourlyCentavos: null,
    graceMinutes: 15,
    blocks: [{ id: "b1", label: "Overnight", hours: 24, priceCentavos: 129900 }],
    ...overrides,
  };
}

test("overnight checkout lands on the next fixed check-out time", () => {
  const checkIn = new Date("2026-12-21T12:00:00.000Z");
  assert.equal(
    computeExpectedCheckOut(plan(), 24, checkIn).toISOString(),
    "2026-12-22T04:00:00.000Z",
  );
  const hourly = plan({ kind: "HOURLY", checkOutTime: null });
  assert.equal(
    computeExpectedCheckOut(hourly, 6, checkIn).toISOString(),
    "2026-12-21T18:00:00.000Z",
  );
});

test("overnight quote multiplies nights and keeps the standard rate", () => {
  const quote = quoteStay({
    plan: plan(),
    block: { id: "b1", label: "Overnight", hours: 24, priceCentavos: 129900 },
    checkInAt: new Date("2026-12-21T12:00:00.000Z"),
    nights: 3,
  });
  assert.equal(quote.quantity, 3);
  assert.equal(quote.chargeCentavos, 389700);
  assert.equal(quote.standardChargeCentavos, 389700);
  assert.equal(quote.rateSource, "PLAN_BLOCK");
  assert.equal(quote.expectedCheckOutAt.toISOString(), "2026-12-24T04:00:00.000Z");
});

test("manual rate override replaces the block price and is flagged", () => {
  const quote = quoteStay({
    plan: plan({ kind: "HOURLY", checkOutTime: null }),
    block: { id: "b2", label: "3 Hours", hours: 3, priceCentavos: 35000 },
    checkInAt: new Date("2026-12-21T06:00:00.000Z"),
    manualRateCentavos: 30000,
  });
  assert.equal(quote.quantity, 1);
  assert.equal(quote.chargeCentavos, 30000);
  assert.equal(quote.standardChargeCentavos, 35000);
  assert.equal(quote.rateSource, "MANUAL_OVERRIDE");
});

test("late checkout is free inside grace and bills started hours after it", () => {
  const expected = new Date("2026-12-21T04:00:00.000Z");
  const inside = lateCheckoutQuote({
    stayId: "s1",
    expectedCheckOutAt: expected,
    asOf: new Date("2026-12-21T04:10:00.000Z"),
    graceMinutes: 15,
    hourlyRateCentavos: 20000,
  });
  assert.equal(inside.feeCentavos, 0);

  const late = lateCheckoutQuote({
    stayId: "s1",
    expectedCheckOutAt: expected,
    asOf: new Date("2026-12-21T05:40:00.000Z"),
    graceMinutes: 15,
    hourlyRateCentavos: 20000,
  });
  assert.equal(late.lateMinutes, 100);
  assert.equal(late.billableHours, 2);
  assert.equal(late.feeCentavos, 40000);
});

test("pending late fee is quoted without a folio charge and zero once one exists", () => {
  const input = {
    stayId: "s1",
    expectedCheckOutAt: new Date("2026-12-21T04:00:00.000Z"),
    asOf: new Date("2026-12-21T05:40:00.000Z"),
    ratePlan: plan({ lateCheckoutHourlyCentavos: 20000 }),
    rateBlock: { priceCentavos: 129900, hours: 24 },
    folioItems: [] as { kind: string; voidedAt?: Date | null }[],
  };
  assert.equal(pendingLateCheckout(input).feeCentavos, 40000);
  assert.equal(
    pendingLateCheckout({ ...input, folioItems: [{ kind: "LATE_CHECKOUT" }] }).feeCentavos,
    0,
  );
  assert.equal(
    pendingLateCheckout({ ...input, folioItems: [{ kind: "LATE_CHECKOUT", voidedAt: new Date() }] }).feeCentavos,
    40000,
  );
});

test("hourly rate falls back to block price divided by hours", () => {
  assert.equal(planHourlyRate(plan(), 55000, 6), 9167);
  assert.equal(planHourlyRate(plan({ lateCheckoutHourlyCentavos: 15000 }), 55000, 6), 15000);
});

test("folio summary ignores voided lines and nets discounts", () => {
  const summary = summarizeFolio([
    { amountCentavos: 129900 },
    { amountCentavos: 5000 },
    { amountCentavos: -10000 },
    { amountCentavos: 99900, voidedAt: new Date() },
  ]);
  assert.deepEqual(summary, { chargesCentavos: 134900, discountsCentavos: 10000, totalCentavos: 124900 });
  assert.equal(balanceDue(124900, [{ amountCentavos: 100000 }, { amountCentavos: 24900 }]), 0);
  assert.equal(balanceDue(124900, [{ amountCentavos: 50000, voidedAt: new Date() }]), 124900);
});
