"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions/common";
import type { getSettingsData } from "@/lib/frontdesk";
import {
  saveHotelSettingsAction,
  saveProductAction,
  saveRoomAction,
  saveRoomTypeAction,
  saveStaffAction,
} from "@/lib/actions/settings";
import {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_OPTIONS,
  RATE_PLAN_KIND_LABELS,
  ROLE_LABELS,
  ROOM_STATUS_LABELS,
} from "@/lib/labels";
import { centavosToPesoInput, formatCentavos } from "@/lib/money";
import { phtDateTimeLocalValue } from "@/lib/time";
import { RatePlanForm, type RatePlanFormValues } from "./rate-plan-form";
import {
  ErrorBox,
  Field,
  PageHeader,
  StatusPill,
  btnGhostClass,
  btnInfoClass,
  btnPrimaryClass,
  inputClass,
  selectClass,
} from "./ui";

type SettingsData = Awaited<ReturnType<typeof getSettingsData>>;
type Action = (previous: FormState, formData: FormData) => Promise<FormState>;
type Toast = { message: string; seq: number };

const shellClass = "rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5";
const cardClass = "rounded-xl border border-navy-900/10 bg-cream-100/60 p-3 sm:p-4";

function Section({
  title,
  count,
  hint,
  defaultOpen = false,
  children,
}: {
  title: string;
  count: number;
  hint: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={shellClass} open={defaultOpen || undefined}>
      <summary className="group flex cursor-pointer list-none items-center justify-between gap-3 font-display text-xl font-bold text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass-700">
        <span>{title}</span>
        <span className="flex items-center gap-3">
          <span className="rounded-full border border-navy-900/20 px-2.5 py-0.5 text-xs font-semibold text-ink-600">
            {count}
          </span>
          <span aria-hidden="true" className="text-ink-600 transition-transform duration-150 group-open:rotate-180">
            ▾
          </span>
        </span>
      </summary>
      <div className="mt-4 flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-ink-600">{hint}</p>
        {children}
      </div>
    </details>
  );
}

function ActivePill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-bold tracking-[0.04em] uppercase ${
        active ? "border-emerald-700/35 bg-emerald-50 text-emerald-700" : "border-ink-600/20 bg-cream-200/60 text-ink-600"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="px-1 text-sm text-ink-600">{children}</p>;
}

function EditorForm({
  action,
  submitLabel,
  onSaved,
  resetOnSuccess = false,
  onCancel,
  submitClassName = btnPrimaryClass,
  children,
  className = "flex flex-wrap items-end gap-3",
}: {
  action: Action;
  submitLabel: string;
  onSaved: () => void;
  resetOnSuccess?: boolean;
  onCancel?: () => void;
  submitClassName?: string;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef<FormState | null>(null);
  const fieldErrors = state.fieldErrors ? Object.entries(state.fieldErrors) : [];

  useEffect(() => {
    if (state.savedAt && handled.current !== state) {
      handled.current = state;
      if (resetOnSuccess) formRef.current?.reset();
      onSaved();
    }
  }, [state, onSaved, resetOnSuccess]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {state.formError ? (
        <div className="w-full">
          <ErrorBox>{state.formError}</ErrorBox>
        </div>
      ) : null}
      {fieldErrors.length > 0 ? (
        <ul
          role="alert"
          className="w-full list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700"
        >
          {fieldErrors.map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={pending} aria-busy={pending} className={submitClassName}>
        {pending ? "Saving…" : submitLabel}
      </button>
      {onCancel ? (
        <button type="button" onClick={onCancel} className={btnGhostClass}>
          Cancel
        </button>
      ) : null}
    </form>
  );
}

function Row({
  summary,
  meta,
  editing,
  onEdit,
  editor,
}: {
  summary: ReactNode;
  meta: ReactNode;
  editing: boolean;
  onEdit: () => void;
  editor: ReactNode;
}) {
  return (
    <li className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">{summary}</div>
          <p className="mt-1 text-sm text-ink-600">{meta}</p>
        </div>
        {!editing ? (
          <button type="button" onClick={onEdit} className={`${btnInfoClass} px-3`}>
            Edit
          </button>
        ) : null}
      </div>
      {editing ? <div className="mt-3 border-t border-navy-900/10 pt-3">{editor}</div> : null}
    </li>
  );
}

function ActiveCheck({ id, defaultChecked = true }: { id: string; defaultChecked?: boolean }) {
  return (
    <label htmlFor={id} className="flex h-11 items-center gap-2 text-sm font-semibold text-ink-900">
      <input id={id} type="checkbox" name="active" defaultChecked={defaultChecked} className="size-4 accent-navy-900" />
      Active
    </label>
  );
}

function RoomTypeFields({
  prefix,
  roomType,
}: {
  prefix: string;
  roomType?: SettingsData["roomTypes"][number];
}) {
  return (
    <>
      {roomType ? <input type="hidden" name="id" value={roomType.id} /> : null}
      <Field label="Name" htmlFor={`${prefix}-name`} className="w-full sm:w-40">
        <input
          id={`${prefix}-name`}
          name="name"
          required
          placeholder="e.g. Deluxe"
          defaultValue={roomType?.name}
          className={inputClass}
        />
      </Field>
      <Field label="Capacity (guests)" htmlFor={`${prefix}-capacity`} className="w-28">
        <input
          id={`${prefix}-capacity`}
          name="capacity"
          type="number"
          min={1}
          max={20}
          required
          defaultValue={roomType?.capacity ?? 2}
          className={inputClass}
        />
      </Field>
      <Field label="Extra bed (₱)" htmlFor={`${prefix}-bed`} className="w-32">
        <input
          id={`${prefix}-bed`}
          name="extraBedFee"
          inputMode="decimal"
          required
          defaultValue={centavosToPesoInput(roomType?.extraBedFeeCentavos ?? 0)}
          className={inputClass}
        />
      </Field>
      <Field label="Extra person (₱)" htmlFor={`${prefix}-person`} className="w-32">
        <input
          id={`${prefix}-person`}
          name="extraPersonFee"
          inputMode="decimal"
          required
          defaultValue={centavosToPesoInput(roomType?.extraPersonFeeCentavos ?? 0)}
          className={inputClass}
        />
      </Field>
      <Field label="Description" htmlFor={`${prefix}-desc`} className="min-w-[200px] flex-1">
        <input
          id={`${prefix}-desc`}
          name="description"
          defaultValue={roomType?.description ?? ""}
          className={inputClass}
        />
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={roomType?.active ?? true} />
    </>
  );
}

function RoomFields({
  prefix,
  room,
  roomTypes,
}: {
  prefix: string;
  room?: SettingsData["rooms"][number];
  roomTypes: { id: string; name: string }[];
}) {
  return (
    <>
      {room ? <input type="hidden" name="id" value={room.id} /> : null}
      <Field label="Room number" htmlFor={`${prefix}-number`} className="w-32">
        <input
          id={`${prefix}-number`}
          name="number"
          required
          placeholder="101"
          defaultValue={room?.number}
          className={inputClass}
        />
      </Field>
      <Field label="Floor" htmlFor={`${prefix}-floor`} className="w-24">
        <input
          id={`${prefix}-floor`}
          name="floor"
          type="number"
          min={0}
          max={99}
          required
          defaultValue={room?.floor ?? 1}
          className={inputClass}
        />
      </Field>
      <Field label="Room type" htmlFor={`${prefix}-type`} className="w-40">
        <select
          id={`${prefix}-type`}
          name="roomTypeId"
          required
          defaultValue={room?.roomTypeId ?? roomTypes[0]?.id ?? ""}
          className={selectClass}
        >
          {roomTypes.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Notes" htmlFor={`${prefix}-notes`} className="min-w-[200px] flex-1">
        <input id={`${prefix}-notes`} name="notes" defaultValue={room?.notes ?? ""} className={inputClass} />
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={room?.active ?? true} />
    </>
  );
}

function ProductFields({
  prefix,
  product,
}: {
  prefix: string;
  product?: SettingsData["products"][number];
}) {
  return (
    <>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <Field label="Name" htmlFor={`${prefix}-name`} className="w-full sm:w-44">
        <input
          id={`${prefix}-name`}
          name="name"
          required
          placeholder="e.g. Bottled water"
          defaultValue={product?.name}
          className={inputClass}
        />
      </Field>
      <Field label="Category" htmlFor={`${prefix}-category`} className="w-36">
        <select
          id={`${prefix}-category`}
          name="category"
          defaultValue={product?.category ?? "WATER"}
          required
          className={selectClass}
        >
          {PRODUCT_CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Price (₱)" htmlFor={`${prefix}-price`} className="w-32">
        <input
          id={`${prefix}-price`}
          name="price"
          inputMode="decimal"
          required
          placeholder="0.00"
          defaultValue={product ? centavosToPesoInput(product.priceCentavos) : undefined}
          className={inputClass}
        />
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={product?.active ?? true} />
    </>
  );
}

function StaffFields({
  prefix,
  member,
  isSelf,
}: {
  prefix: string;
  member?: SettingsData["staff"][number];
  isSelf: boolean;
}) {
  return (
    <>
      {member ? <input type="hidden" name="id" value={member.id} /> : null}
      <Field label="Name" htmlFor={`${prefix}-name`} className="w-full sm:w-40">
        <input id={`${prefix}-name`} name="name" required defaultValue={member?.name} className={inputClass} />
      </Field>
      <Field label="Email" htmlFor={`${prefix}-email`} className="w-full sm:w-52">
        <input
          id={`${prefix}-email`}
          name="email"
          type="email"
          required
          autoComplete="off"
          defaultValue={member?.email}
          className={inputClass}
        />
      </Field>
      <Field label={member ? "New password" : "Temporary password"} htmlFor={`${prefix}-password`} className="w-48">
        <input
          id={`${prefix}-password`}
          name="password"
          type="password"
          required={!member}
          minLength={8}
          autoComplete="new-password"
          placeholder={member ? "Leave blank to keep" : "At least 8 characters"}
          className={inputClass}
        />
      </Field>
      <Field label="Role" htmlFor={`${prefix}-role`} className="w-36">
        <select id={`${prefix}-role`} name="role" defaultValue={member?.role ?? "FRONT_DESK"} required className={selectClass}>
          <option value="FRONT_DESK">{ROLE_LABELS.FRONT_DESK}</option>
          <option value="HOUSEKEEPING">{ROLE_LABELS.HOUSEKEEPING}</option>
          <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
        </select>
      </Field>
      <ActiveCheck id={`${prefix}-active`} defaultChecked={member?.active ?? true} />
      {isSelf ? (
        <p className="w-full text-xs text-ink-600">This is your account. You cannot deactivate or demote yourself.</p>
      ) : null}
    </>
  );
}

function planToFormValues(plan: SettingsData["plans"][number]): RatePlanFormValues {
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

export function SettingsClient({ data, currentUserId }: { data: SettingsData; currentUserId: string }) {
  const { roomTypes, rooms, plans, products, staff, hotel } = data;
  const [toast, setToast] = useState<Toast | null>(null);
  const [planAddKey, setPlanAddKey] = useState(0);
  const [editing, setEditing] = useState<Record<string, string | null>>({});
  const roomTypeOptions = roomTypes.map((roomType) => ({ id: roomType.id, name: roomType.name }));
  const firstRoomTypeId = roomTypes[0]?.id ?? "";

  const showToast = (message: string) =>
    setToast((current) => ({ message, seq: (current?.seq ?? 0) + 1 }));
  const openEditor = (section: string, id: string) => setEditing((current) => ({ ...current, [section]: id }));
  const closeEditor = (section: string) => setEditing((current) => ({ ...current, [section]: null }));
  const savedEditor = (section: string, message: string) => () => {
    closeEditor(section);
    showToast(message);
  };

  const nextStep =
    roomTypes.length === 0 ? "roomTypes" : rooms.length === 0 ? "rooms" : plans.length === 0 ? "ratePlans" : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Set up in order: room types, rooms, then rate plans. Products and staff accounts are optional. Changes apply to the front desk immediately."
      />

      <Section title="Hotel details" count={1} hint="Shown on hotel documents such as receipts and invoices.">
        <div className={cardClass}>
          <EditorForm
            action={saveHotelSettingsAction}
            submitLabel="Save hotel details"
            onSaved={() => showToast("Hotel details saved")}
          >
            <Field label="Hotel name" htmlFor="hotel-name" className="w-full sm:w-64">
              <input id="hotel-name" name="name" required defaultValue={hotel.name} className={inputClass} />
            </Field>
            <Field label="Address" htmlFor="hotel-address" className="w-full sm:w-72">
              <input id="hotel-address" name="address" defaultValue={hotel.address ?? ""} className={inputClass} />
            </Field>
            <Field label="Phone" htmlFor="hotel-phone" className="w-40">
              <input id="hotel-phone" name="phone" defaultValue={hotel.phone ?? ""} className={inputClass} />
            </Field>
            <Field label="Email" htmlFor="hotel-email" className="w-full sm:w-56">
              <input id="hotel-email" name="email" type="email" defaultValue={hotel.email ?? ""} className={inputClass} />
            </Field>
            <Field label="TIN (optional)" htmlFor="hotel-tin" className="w-44">
              <input id="hotel-tin" name="tin" defaultValue={hotel.tin ?? ""} className={inputClass} />
            </Field>
          </EditorForm>
        </div>
      </Section>

      <Section
        title="Room types"
        count={roomTypes.length}
        hint="Room types group rooms and set capacity plus extra bed and extra person fees."
        defaultOpen
      >
        <div className={cardClass}>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a room type</p>
          <EditorForm
            action={saveRoomTypeAction}
            submitLabel="Add room type"
            submitClassName={btnInfoClass}
            resetOnSuccess
            onSaved={() => showToast("Room type added")}
          >
            <RoomTypeFields prefix="new-rt" />
          </EditorForm>
        </div>

        {roomTypes.length === 0 ? (
          <EmptyNote>No room types yet. Add one above, for example Standard or Deluxe.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {roomTypes.map((roomType) => {
              const isEditing = editing.roomTypes === roomType.id;
              return (
                <Row
                  key={roomType.id}
                  editing={isEditing}
                  onEdit={() => openEditor("roomTypes", roomType.id)}
                  summary={
                    <>
                      {roomType.name}
                      <ActivePill active={roomType.active} />
                    </>
                  }
                  meta={`Sleeps ${roomType.capacity} · Extra bed ${formatCentavos(roomType.extraBedFeeCentavos)} · Extra person ${formatCentavos(roomType.extraPersonFeeCentavos)} · ${roomType._count.rooms} room${roomType._count.rooms === 1 ? "" : "s"} · ${roomType._count.ratePlans} rate plan${roomType._count.ratePlans === 1 ? "" : "s"}`}
                  editor={
                    <EditorForm
                      action={saveRoomTypeAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("roomTypes", `${roomType.name} updated`)}
                      onCancel={() => closeEditor("roomTypes")}
                    >
                      <RoomTypeFields prefix={`rt-${roomType.id}`} roomType={roomType} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        )}
      </Section>

      <Section
        title="Rooms"
        count={rooms.length}
        hint="Each room belongs to a room type. Turn a room off to hide it from new bookings without deleting its history."
        defaultOpen={nextStep === "rooms"}
      >
        {roomTypes.length === 0 ? (
          <EmptyNote>Add a room type first, then create rooms.</EmptyNote>
        ) : (
          <div className={cardClass}>
            <p className="mb-3 text-sm font-semibold text-ink-900">Add a room</p>
            <EditorForm
              action={saveRoomAction}
              submitLabel="Add room"
              submitClassName={btnInfoClass}
              resetOnSuccess
              onSaved={() => showToast("Room added")}
            >
              <RoomFields prefix="new-room" roomTypes={roomTypeOptions} />
            </EditorForm>
          </div>
        )}

        {roomTypes.length > 0 && rooms.length === 0 ? (
          <EmptyNote>No rooms yet. Add one above, for example room 101.</EmptyNote>
        ) : null}

        {rooms.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {rooms.map((room) => {
              const isEditing = editing.rooms === room.id;
              return (
                <Row
                  key={room.id}
                  editing={isEditing}
                  onEdit={() => openEditor("rooms", room.id)}
                  summary={
                    <>
                      Room {room.number}
                      <StatusPill status={room.status} label={ROOM_STATUS_LABELS[room.status]} />
                      <ActivePill active={room.active} />
                    </>
                  }
                  meta={`Floor ${room.floor} · ${room.roomType.name}${room.notes ? ` · ${room.notes}` : ""}`}
                  editor={
                    <EditorForm
                      action={saveRoomAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("rooms", `Room ${room.number} updated`)}
                      onCancel={() => closeEditor("rooms")}
                    >
                      <RoomFields prefix={`room-${room.id}`} room={room} roomTypes={roomTypeOptions} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        ) : null}
      </Section>

      <Section
        title="Rate plans"
        count={plans.length}
        hint="A rate plan sets prices for a room type: how many hours each stay lasts and what it costs."
        defaultOpen={nextStep === "ratePlans"}
      >
        {roomTypes.length === 0 ? (
          <EmptyNote>Add a room type first, then create rate plans for it.</EmptyNote>
        ) : (
          <div className={cardClass}>
            <p className="mb-3 text-sm font-semibold text-ink-900">Add a rate plan</p>
            <RatePlanForm
              key={planAddKey}
              roomTypes={roomTypeOptions}
              values={newPlanValues(firstRoomTypeId)}
              onSaved={() => {
                setPlanAddKey((current) => current + 1);
                showToast("Rate plan added");
              }}
            />
          </div>
        )}

        {roomTypes.length > 0 && plans.length === 0 ? (
          <EmptyNote>No rate plans yet. Add one above, for example a 24-hour overnight at ₱1,299.</EmptyNote>
        ) : null}

        {plans.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {plans.map((plan) => {
              const isEditing = editing.ratePlans === plan.id;
              const activeBlocks = plan.blocks.filter((block) => block.active);
              return (
                <Row
                  key={plan.id}
                  editing={isEditing}
                  onEdit={() => openEditor("ratePlans", plan.id)}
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
                      roomTypes={roomTypeOptions}
                      values={planToFormValues(plan)}
                      onSaved={savedEditor("ratePlans", `${plan.name} updated`)}
                      onCancel={() => closeEditor("ratePlans")}
                    />
                  }
                />
              );
            })}
          </ul>
        ) : null}
      </Section>

      <Section
        title="Products"
        count={products.length}
        hint="Items the front desk can add to a guest's bill, such as bottled water or snacks."
        defaultOpen={false}
      >
        <div className={cardClass}>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a product</p>
          <EditorForm
            action={saveProductAction}
            submitLabel="Add product"
            submitClassName={btnInfoClass}
            resetOnSuccess
            onSaved={() => showToast("Product added")}
          >
            <ProductFields prefix="new-product" />
          </EditorForm>
        </div>

        {products.length === 0 ? (
          <EmptyNote>No products yet. Optional — add one if you sell water, snacks, or toiletries.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {products.map((product) => {
              const isEditing = editing.products === product.id;
              return (
                <Row
                  key={product.id}
                  editing={isEditing}
                  onEdit={() => openEditor("products", product.id)}
                  summary={
                    <>
                      {product.name}
                      <ActivePill active={product.active} />
                    </>
                  }
                  meta={`${PRODUCT_CATEGORY_LABELS[product.category]} · ${formatCentavos(product.priceCentavos)}`}
                  editor={
                    <EditorForm
                      action={saveProductAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("products", `${product.name} updated`)}
                      onCancel={() => closeEditor("products")}
                    >
                      <ProductFields prefix={`product-${product.id}`} product={product} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        )}
      </Section>

      <Section
        title="Staff accounts"
        count={staff.length}
        hint="People who can sign in. Front desk handles stays; housekeeping sees only the housekeeping page; administrators can also override rates and change settings."
        defaultOpen={false}
      >
        <div className={cardClass}>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a staff account</p>
          <EditorForm
            action={saveStaffAction}
            submitLabel="Add staff"
            submitClassName={btnInfoClass}
            resetOnSuccess
            onSaved={() => showToast("Staff account added")}
          >
            <StaffFields prefix="new-staff" isSelf={false} />
          </EditorForm>
        </div>

        {staff.length === 0 ? (
          <EmptyNote>No staff accounts yet.</EmptyNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {staff.map((member) => {
              const isEditing = editing.staff === member.id;
              return (
                <Row
                  key={member.id}
                  editing={isEditing}
                  onEdit={() => openEditor("staff", member.id)}
                  summary={
                    <>
                      {member.name}
                      {member.id === currentUserId ? (
                        <span className="text-xs font-normal text-ink-600">(you)</span>
                      ) : null}
                      <span className="font-normal text-ink-600">· {ROLE_LABELS[member.role]}</span>
                      <ActivePill active={member.active} />
                    </>
                  }
                  meta={member.email}
                  editor={
                    <EditorForm
                      action={saveStaffAction}
                      submitLabel="Save changes"
                      onSaved={savedEditor("staff", `${member.name} updated`)}
                      onCancel={() => closeEditor("staff")}
                    >
                      <StaffFields prefix={`staff-${member.id}`} member={member} isSelf={member.id === currentUserId} />
                    </EditorForm>
                  }
                />
              );
            })}
          </ul>
        )}
      </Section>

      <p className="text-xs leading-relaxed text-ink-600">
        Money values are entered in pesos with up to two decimals and stored as exact centavos. Times follow Manila time
        (UTC+8).
      </p>

      {toast ? (
        <div
          key={toast.seq}
          className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 sm:justify-end sm:pr-6"
        >
          <p
            role="status"
            className="animate-[toast-pop_2.8s_ease_forwards] rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-cream-50 shadow-lg shadow-emerald-700/25"
          >
            {toast.message}
          </p>
        </div>
      ) : null}
    </div>
  );
}
