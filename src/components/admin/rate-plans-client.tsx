"use client";

import { useState } from "react";
import Link from "next/link";
import type { getRatePlanSettings } from "@/lib/admin";
import { RATE_PLAN_KIND_LABELS } from "@/lib/labels";
import { centavosToPesoInput, formatCentavos } from "@/lib/money";
import { phtDateTimeLocalValue } from "@/lib/time";
import { EmptyState, linkClass } from "@/components/ui";
import { RatePlanForm, type RatePlanFormValues } from "@/components/rate-plan-form";
import { ActivePill, AdminSectionHeader, EmptyNote, Row, Toast, panelClass, useToast } from "./editor";

type RatePlanData = Awaited<ReturnType<typeof getRatePlanSettings>>;

function planToFormValues(plan: RatePlanData["plans"][number]): RatePlanFormValues {
  return {
    id: plan.id,
    roomTypeId: plan.roomTypeId,
    name: plan.name,
    kind: plan.kind,
    description: plan.description ?? "",
    checkOutTime: plan.checkOutTime ?? "",
    graceMinutes: plan.graceMinutes,
    lateCheckoutHourly:
      plan.lateCheckoutHourlyCentavos !== null ? centavosToPesoInput(plan.lateCheckoutHourlyCentavos) : "",
    validFrom: plan.validFrom ? phtDateTimeLocalValue(plan.validFrom) : "",
    validUntil: plan.validUntil ? phtDateTimeLocalValue(plan.validUntil) : "",
    active: plan.active,
    blocks: plan.blocks.map((block) => ({
      label: block.label,
      hours: block.hours,
      price: centavosToPesoInput(block.priceCentavos),
      active: block.active,
    })),
  };
}

const newPlanValues = (roomTypeId: string): RatePlanFormValues => ({
  roomTypeId,
  name: "",
  kind: "OVERNIGHT",
  description: "",
  checkOutTime: "12:00",
  graceMinutes: 15,
  lateCheckoutHourly: "",
  validFrom: "",
  validUntil: "",
  active: true,
  blocks: [{ label: "", hours: 24, price: "", active: true }],
});

export function RatePlansClient({ data }: { data: RatePlanData }) {
  const { plans, roomTypes } = data;
  const { toast, showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addKey, setAddKey] = useState(0);

  if (roomTypes.length === 0) {
    return (
      <EmptyState>
        Add a room type first, then create rate plans for it.{" "}
        <Link href="/admin/rooms" className={linkClass}>
          Go to rooms &amp; types
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className={panelClass}>
        <p className="mb-3 text-sm font-semibold text-ink-900">Add a rate plan</p>
        <RatePlanForm
          key={addKey}
          roomTypes={roomTypes}
          values={newPlanValues(roomTypes[0].id)}
          onSaved={() => {
            setAddKey((current) => current + 1);
            showToast("Rate plan added");
          }}
        />
      </div>

      <section className="flex flex-col gap-3">
        <AdminSectionHeader
          title="All rate plans"
          count={plans.length}
          hint="A rate plan sets prices for a room type: how many hours each stay lasts and what it costs."
        />
        {plans.length === 0 ? (
          <EmptyNote>No rate plans yet. Add one above, for example a 24-hour overnight at ₱1,299.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {plans.map((plan) => {
              const isEditing = editingId === plan.id;
              const activeBlocks = plan.blocks.filter((block) => block.active);
              return (
                <Row
                  key={plan.id}
                  editing={isEditing}
                  onEdit={() => setEditingId(plan.id)}
                  summary={
                    <>
                      {plan.name}
                      <span className="font-normal text-ink-600">· {plan.roomType.name}</span>
                      <ActivePill active={plan.active} />
                    </>
                  }
                  meta={`${RATE_PLAN_KIND_LABELS[plan.kind]} · ${
                    activeBlocks.length > 0
                      ? activeBlocks.map((block) => `${block.hours}h ${formatCentavos(block.priceCentavos)}`).join(" · ")
                      : "No rates"
                  }`}
                  editor={
                    <RatePlanForm
                      roomTypes={roomTypes}
                      values={planToFormValues(plan)}
                      onSaved={() => {
                        setEditingId(null);
                        showToast(`${plan.name} updated`);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      <Toast toast={toast} />
    </div>
  );
}
