"use client";

import { useActionState, useState } from "react";
import { createReservationAction } from "@/lib/actions/reservations";
import { walkInCheckInAction } from "@/lib/actions/stays";
import type { PlanOption, RoomOption } from "@/lib/frontdesk";
import {
  ID_TYPE_OPTIONS,
  RATE_PLAN_KIND_LABELS,
  roomStatusLabel,
  roomStatusTone,
} from "@/lib/labels";
import { formatCentavos, parsePesoToCentavos } from "@/lib/money";
import { quoteStay } from "@/lib/rates/engine";
import { formatPhtDateTime } from "@/lib/time";
import { SearchSelect, type SearchSelectOption, type SearchSelectTone } from "./search-select";
import { ErrorBox, Field, btnPrimaryClass, btnSuccessClass, inputClass, selectClass } from "./ui";

export function BookingForm({
  mode,
  rooms,
  plans,
  role,
  initialRoomId,
  defaultCheckIn,
}: {
  mode: "walkin" | "reservation";
  rooms: RoomOption[];
  plans: PlanOption[];
  role: string;
  initialRoomId?: string;
  defaultCheckIn?: string;
}) {
  const [roomId, setRoomId] = useState(
    initialRoomId && rooms.some((room) => room.id === initialRoomId) ? initialRoomId : "",
  );
  const [planId, setPlanId] = useState("");
  const [blockId, setBlockId] = useState("");
  const [nights, setNights] = useState(1);
  const [checkInAt, setCheckInAt] = useState(defaultCheckIn ?? "");
  const [manualRate, setManualRate] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const action = mode === "walkin" ? walkInCheckInAction : createReservationAction;
  const [state, formAction, pending] = useActionState(action, {});

  const room = rooms.find((item) => item.id === roomId);
  const roomPlans = room ? plans.filter((plan) => plan.roomTypeId === room.roomTypeId) : [];
  const plan = roomPlans.find((item) => item.id === planId);
  const blocks = plan?.blocks ?? [];
  const block = blocks.find((item) => item.id === blockId);

  let checkInDate: Date | null = null;
  if (mode === "walkin") {
    checkInDate = new Date();
  } else if (checkInAt) {
    const parsed = new Date(`${checkInAt}:00+08:00`);
    if (!Number.isNaN(parsed.getTime())) checkInDate = parsed;
  }

  let manualCentavos: number | undefined;
  if (role === "ADMIN" && manualRate.trim()) {
    try {
      manualCentavos = parsePesoToCentavos(manualRate);
    } catch {
      manualCentavos = undefined;
    }
  }

  const quote =
    plan && block && checkInDate
      ? quoteStay({
          plan: {
            id: plan.id,
            name: plan.name,
            kind: plan.kind,
            checkOutTime: plan.checkOutTime,
            lateCheckoutHourlyCentavos: null,
            graceMinutes: plan.graceMinutes,
            blocks: blocks.map((item) => ({
              id: item.id,
              label: item.label,
              hours: item.hours,
              priceCentavos: item.priceCentavos,
            })),
          },
          block,
          checkInAt: checkInDate,
          nights: plan.kind === "HOURLY" ? undefined : Math.max(1, nights),
          manualRateCentavos: manualCentavos,
        })
      : null;

  const errors = state.fieldErrors ? Object.values(state.fieldErrors) : [];

  const roomOptions: SearchSelectOption[] = rooms.map((item) => ({
    value: item.id,
    label: `Room ${item.number}`,
    description: `Floor ${item.floor} · ${item.roomTypeName}`,
    badge: { label: roomStatusLabel(item.status), tone: roomStatusTone(item.status) },
    keywords: `${item.number} ${item.status} floor ${item.floor} ${item.roomTypeName}`,
  }));
  const planOptions: SearchSelectOption[] = roomPlans.map((item) => ({
    value: item.id,
    label: item.name,
    description:
      item.kind !== "HOURLY" && item.checkOutTime ? `Check-out ${item.checkOutTime}` : "Hourly stay blocks",
    badge: {
      label: RATE_PLAN_KIND_LABELS[item.kind],
      tone: (item.kind === "PROMO" ? "plum" : item.kind === "OVERNIGHT" ? "brass" : "neutral") as SearchSelectTone,
    },
    keywords: `${item.name} ${item.kind} ${item.checkOutTime ?? ""}`,
  }));
  const blockOptions: SearchSelectOption[] = blocks.map((item) => ({
    value: item.id,
    label: item.label,
    badge: { label: formatCentavos(item.priceCentavos), tone: "neutral" },
    keywords: `${item.label} ${item.hours} hours ${formatCentavos(item.priceCentavos)}`,
  }));

  if (rooms.length === 0) {
    return (
      <ErrorBox>
        {mode === "walkin"
          ? "No rooms are available right now. Finish a cleaning or check-out first."
          : "No bookable rooms yet. Ask the administrator to add rooms in the admin console."}
      </ErrorBox>
    );
  }

  return (
    <form action={formAction} noValidate className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-5">
        {state.formError ? <ErrorBox>{state.formError}</ErrorBox> : null}
        {errors.length > 0 ? (
          <ul className="list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        ) : null}

        <fieldset className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <legend className="px-1 font-display text-lg font-bold text-ink-900">Guest</legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="guestFullName" className="sm:col-span-2">
              <input id="guestFullName" name="guestFullName" required autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Mobile number" htmlFor="guestMobile">
              <input
                id="guestMobile"
                name="guestMobile"
                type="tel"
                inputMode="tel"
                required
                autoComplete="off"
                placeholder="09xx xxx xxxx"
                className={inputClass}
              />
            </Field>
            <Field label="ID type" htmlFor="idType">
              <select id="idType" name="idType" defaultValue="" className={selectClass}>
                <option value="">None</option>
                {ID_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="ID number" htmlFor="idNumber">
              <input id="idNumber" name="idNumber" autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Plate number" htmlFor="plateNumber">
              <input id="plateNumber" name="plateNumber" autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Notes" htmlFor="guestNotes" className="sm:col-span-2">
              <textarea id="guestNotes" name="guestNotes" rows={2} className={`${inputClass} h-auto min-h-16 py-2`} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
          <legend className="px-1 font-display text-lg font-bold text-ink-900">
            {mode === "walkin" ? "Room & rate" : "Stay plan"}
          </legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Room" htmlFor="roomId" hint={`Capacity ${room?.capacity ?? 2} guests`}>
              <SearchSelect
                id="roomId"
                name="roomId"
                required
                options={roomOptions}
                value={room?.id ?? ""}
                onChange={(nextRoomId) => {
                  setRoomId(nextRoomId);
                  setPlanId("");
                  setBlockId("");
                }}
                placeholder="Select a room"
                searchPlaceholder="Search rooms"
              />
            </Field>

            {mode === "reservation" ? (
              <Field label="Planned check-in (Manila time)" htmlFor="checkInAt">
                <input
                  id="checkInAt"
                  name="checkInAt"
                  type="datetime-local"
                  required
                  value={checkInAt}
                  onChange={(event) => setCheckInAt(event.target.value)}
                  className={inputClass}
                />
              </Field>
            ) : null}

            <Field label="Rate plan" htmlFor="ratePlanId">
              <SearchSelect
                id="ratePlanId"
                name="ratePlanId"
                required
                options={planOptions}
                value={plan?.id ?? ""}
                onChange={(nextPlanId) => {
                  setPlanId(nextPlanId);
                  setBlockId("");
                  setNights(1);
                }}
                disabled={!room || roomPlans.length === 0}
                placeholder={room ? "No plans for this room type" : "Select a room first"}
                searchPlaceholder="Search rate plans"
              />
            </Field>

            <Field label="Rate block" htmlFor="rateBlockId">
              <SearchSelect
                id="rateBlockId"
                name="rateBlockId"
                required
                options={blockOptions}
                value={block?.id ?? ""}
                onChange={setBlockId}
                disabled={!plan || blocks.length === 0}
                placeholder={plan ? "No rate blocks" : "Select a rate plan first"}
                searchPlaceholder="Search rate blocks"
              />
            </Field>

            {plan && plan.kind !== "HOURLY" ? (
              <Field label="Nights" htmlFor="nights">
                <input
                  id="nights"
                  name="nights"
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={nights}
                  onChange={(event) => setNights(Math.max(1, Math.min(30, Number(event.target.value) || 1)))}
                  className={inputClass}
                />
              </Field>
            ) : null}

            <Field label="Adults" htmlFor="adults">
              <input id="adults" name="adults" type="number" min={1} max={10} defaultValue={1} required className={inputClass} />
            </Field>
            <Field label="Children" htmlFor="children">
              <input id="children" name="children" type="number" min={0} max={10} defaultValue={0} required className={inputClass} />
            </Field>
            <Field label="Extra beds" htmlFor="extraBeds">
              <input id="extraBeds" name="extraBeds" type="number" min={0} max={5} defaultValue={0} required className={inputClass} />
            </Field>
          </div>
        </fieldset>

        {role === "ADMIN" ? (
          <fieldset className="rounded-2xl border border-brass-700/30 bg-brass-200/25 p-4 sm:p-5">
            <legend className="px-1 font-display text-lg font-bold text-ink-900">Admin rate override</legend>
            <p className="mt-1 text-sm text-ink-600">
              Leave empty to use the standard block price. Overrides are recorded with your name and reason.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Override price per block (₱)" htmlFor="manualRate">
                <input
                  id="manualRate"
                  name="manualRate"
                  inputMode="decimal"
                  placeholder={block ? (block.priceCentavos / 100).toFixed(2) : "0.00"}
                  value={manualRate}
                  onChange={(event) => setManualRate(event.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Override reason" htmlFor="overrideReason">
                <input
                  id="overrideReason"
                  name="overrideReason"
                  value={overrideReason}
                  onChange={(event) => setOverrideReason(event.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
          </fieldset>
        ) : null}
      </div>

      <aside className="flex flex-col gap-4 self-start rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5 lg:sticky lg:top-6">
        <div>
          <h2 className="font-display text-xl font-bold text-ink-900">Price preview</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            Updates as you choose room, plan, and time. Nothing is saved until you submit.
          </p>
        </div>
        {quote && plan && block ? (
          <div className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-ink-600">Room</span>
              <span className="font-semibold">Room {room?.number}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-600">Plan</span>
              <span className="text-right font-semibold">
                {plan.name} · {block.label}
                {quote.quantity > 1 ? ` × ${quote.quantity}` : ""}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-600">Check-in</span>
              <span className="text-right font-semibold">{formatPhtDateTime(quote.checkInAt)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-ink-600">Check-out</span>
              <span className="text-right font-semibold">{formatPhtDateTime(quote.expectedCheckOutAt)}</span>
            </div>
            {quote.rateSource === "MANUAL_OVERRIDE" ? (
              <div className="flex justify-between gap-3 text-brass-700">
                <span>Standard rate</span>
                <span className="line-through">{formatCentavos(quote.standardChargeCentavos)}</span>
              </div>
            ) : null}
            <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-navy-900/10 pt-3">
              <span className="font-semibold text-ink-600">Room charge</span>
              <span className="font-display text-2xl font-bold text-ink-900">{formatCentavos(quote.chargeCentavos)}</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-600">
              Extra bed and extra person fees are added on the folio at check-in based on the room type rules.
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-600">
            {mode === "reservation"
              ? "Fill in the check-in time to see the price."
              : "Choose a room and an active rate plan to see the price."}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !quote}
          aria-busy={pending}
          className={`${mode === "walkin" ? btnSuccessClass : btnPrimaryClass} w-full`}
        >
          {pending ? "Saving…" : mode === "walkin" ? "Check in guest" : "Save reservation"}
        </button>
      </aside>
    </form>
  );
}
