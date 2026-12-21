import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { InlineForm } from "@/components/inline-form";
import { RatePlanForm, type RatePlanFormValues } from "@/components/rate-plan-form";
import { Field, PageHeader, inputClass } from "@/components/ui";
import {
  saveProductAction,
  saveRoomAction,
  saveRoomTypeAction,
  saveStaffAction,
} from "@/lib/actions/settings";
import { getSession } from "@/lib/auth/session";
import { getSettingsData } from "@/lib/frontdesk";
import {
  PRODUCT_CATEGORY_OPTIONS,
  RATE_PLAN_KIND_LABELS,
  ROLE_LABELS,
} from "@/lib/labels";
import { centavosToPesoInput } from "@/lib/money";
import { phtDateTimeLocalValue } from "@/lib/time";

export const metadata: Metadata = { title: "Settings" };

const shellClass = "rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5";

function Section({
  title,
  count,
  children,
  defaultOpen = false,
}: {
  title: string;
  count: number;
  children: ReactNode;
  defaultOpen?: boolean;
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
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

function ItemCard({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-navy-900/10 bg-cream-100/60 p-3 sm:p-4">{children}</div>;
}

function ActiveCheck({ id, defaultChecked = true }: { id: string; defaultChecked?: boolean }) {
  return (
    <label htmlFor={id} className="flex h-11 items-center gap-2 text-sm font-semibold text-ink-900">
      <input id={id} type="checkbox" name="active" defaultChecked={defaultChecked} className="size-4 accent-navy-900" />
      Active
    </label>
  );
}

function planToFormValues(plan: Awaited<ReturnType<typeof getSettingsData>>["plans"][number]): RatePlanFormValues {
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

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/dashboard");

  const { roomTypes, rooms, plans, products, staff } = await getSettingsData();
  const roomTypeOptions = roomTypes.map((roomType) => ({ id: roomType.id, name: roomType.name }));
  const firstRoomTypeId = roomTypes[0]?.id ?? "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        description="Room types, rooms, rate plans, sellable items, and staff accounts. Changes apply to the front desk immediately."
      />

      <Section title="Room types" count={roomTypes.length} defaultOpen>
        <ItemCard>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a room type</p>
          <InlineForm
            action={saveRoomTypeAction}
            submitLabel="Add room type"
            className="flex flex-wrap items-end gap-3"
          >
            <Field label="Name" htmlFor="new-rt-name" className="w-full sm:w-40">
              <input id="new-rt-name" name="name" required placeholder="e.g. Deluxe" className={inputClass} />
            </Field>
            <Field label="Capacity" htmlFor="new-rt-capacity" className="w-24">
              <input
                id="new-rt-capacity"
                name="capacity"
                type="number"
                min={1}
                max={20}
                defaultValue={2}
                required
                className={inputClass}
              />
            </Field>
            <Field label="Extra bed (₱)" htmlFor="new-rt-bed" className="w-32">
              <input
                id="new-rt-bed"
                name="extraBedFee"
                inputMode="decimal"
                defaultValue="0.00"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Extra person (₱)" htmlFor="new-rt-person" className="w-32">
              <input
                id="new-rt-person"
                name="extraPersonFee"
                inputMode="decimal"
                defaultValue="0.00"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Description" htmlFor="new-rt-desc" className="min-w-[200px] flex-1">
              <input id="new-rt-desc" name="description" className={inputClass} />
            </Field>
            <ActiveCheck id="new-rt-active" />
          </InlineForm>
        </ItemCard>

        {roomTypes.map((roomType) => (
          <ItemCard key={roomType.id}>
            <InlineForm
              action={saveRoomTypeAction}
              submitLabel="Save room type"
              className="flex flex-wrap items-end gap-3"
            >
              <input type="hidden" name="id" value={roomType.id} />
              <Field label="Name" htmlFor={`rt-name-${roomType.id}`} className="w-full sm:w-40">
                <input
                  id={`rt-name-${roomType.id}`}
                  name="name"
                  required
                  defaultValue={roomType.name}
                  className={inputClass}
                />
              </Field>
              <Field label="Capacity" htmlFor={`rt-cap-${roomType.id}`} className="w-24">
                <input
                  id={`rt-cap-${roomType.id}`}
                  name="capacity"
                  type="number"
                  min={1}
                  max={20}
                  required
                  defaultValue={roomType.capacity}
                  className={inputClass}
                />
              </Field>
              <Field label="Extra bed (₱)" htmlFor={`rt-bed-${roomType.id}`} className="w-32">
                <input
                  id={`rt-bed-${roomType.id}`}
                  name="extraBedFee"
                  inputMode="decimal"
                  required
                  defaultValue={centavosToPesoInput(roomType.extraBedFeeCentavos)}
                  className={inputClass}
                />
              </Field>
              <Field label="Extra person (₱)" htmlFor={`rt-person-${roomType.id}`} className="w-32">
                <input
                  id={`rt-person-${roomType.id}`}
                  name="extraPersonFee"
                  inputMode="decimal"
                  required
                  defaultValue={centavosToPesoInput(roomType.extraPersonFeeCentavos)}
                  className={inputClass}
                />
              </Field>
              <Field label="Description" htmlFor={`rt-desc-${roomType.id}`} className="min-w-[200px] flex-1">
                <input
                  id={`rt-desc-${roomType.id}`}
                  name="description"
                  defaultValue={roomType.description ?? ""}
                  className={inputClass}
                />
              </Field>
              <ActiveCheck id={`rt-active-${roomType.id}`} defaultChecked={roomType.active} />
            </InlineForm>
          </ItemCard>
        ))}
      </Section>

      <Section title="Rooms" count={rooms.length}>
        <ItemCard>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a room</p>
          <InlineForm action={saveRoomAction} submitLabel="Add room" className="flex flex-wrap items-end gap-3">
            <Field label="Room number" htmlFor="new-room-number" className="w-32">
              <input id="new-room-number" name="number" required placeholder="101" className={inputClass} />
            </Field>
            <Field label="Floor" htmlFor="new-room-floor" className="w-24">
              <input
                id="new-room-floor"
                name="floor"
                type="number"
                min={0}
                max={99}
                defaultValue={1}
                required
                className={inputClass}
              />
            </Field>
            <Field label="Room type" htmlFor="new-room-type" className="w-40">
              <select id="new-room-type" name="roomTypeId" required defaultValue={firstRoomTypeId} className={inputClass}>
                {roomTypeOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Notes" htmlFor="new-room-notes" className="min-w-[200px] flex-1">
              <input id="new-room-notes" name="notes" className={inputClass} />
            </Field>
            <ActiveCheck id="new-room-active" />
          </InlineForm>
        </ItemCard>

        {rooms.map((room) => (
          <ItemCard key={room.id}>
            <InlineForm action={saveRoomAction} submitLabel="Save room" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={room.id} />
              <Field label="Room number" htmlFor={`room-number-${room.id}`} className="w-32">
                <input
                  id={`room-number-${room.id}`}
                  name="number"
                  required
                  defaultValue={room.number}
                  className={inputClass}
                />
              </Field>
              <Field label="Floor" htmlFor={`room-floor-${room.id}`} className="w-24">
                <input
                  id={`room-floor-${room.id}`}
                  name="floor"
                  type="number"
                  min={0}
                  max={99}
                  required
                  defaultValue={room.floor}
                  className={inputClass}
                />
              </Field>
              <Field label="Room type" htmlFor={`room-type-${room.id}`} className="w-40">
                <select
                  id={`room-type-${room.id}`}
                  name="roomTypeId"
                  required
                  defaultValue={room.roomTypeId}
                  className={inputClass}
                >
                  {roomTypeOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Notes" htmlFor={`room-notes-${room.id}`} className="min-w-[200px] flex-1">
                <input
                  id={`room-notes-${room.id}`}
                  name="notes"
                  defaultValue={room.notes ?? ""}
                  className={inputClass}
                />
              </Field>
              <ActiveCheck id={`room-active-${room.id}`} defaultChecked={room.active} />
              <p className="w-full text-xs text-ink-600">Current status: {room.status.toLowerCase()}</p>
            </InlineForm>
          </ItemCard>
        ))}
      </Section>

      <Section title="Rate plans" count={plans.length}>
        <ItemCard>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a rate plan</p>
          {roomTypes.length === 0 ? (
            <p className="text-sm text-ink-600">Add a room type first.</p>
          ) : (
            <RatePlanForm
              roomTypes={roomTypeOptions}
              values={{
                roomTypeId: firstRoomTypeId,
                name: "",
                kind: "OVERNIGHT",
                description: "",
                checkOutTime: "12:00",
                graceMinutes: 15,
                lateCheckoutHourly: "",
                validFrom: "",
                validUntil: "",
                active: true,
                blocks: [{ label: "Overnight", hours: 24, price: "", active: true }],
              }}
            />
          )}
        </ItemCard>

        {plans.map((plan) => (
          <ItemCard key={plan.id}>
            <p className="mb-3 text-sm font-semibold text-ink-900">
              {plan.roomType.name} · {plan.name}{" "}
              <span className="font-normal text-ink-600">({RATE_PLAN_KIND_LABELS[plan.kind]})</span>
            </p>
            <RatePlanForm roomTypes={roomTypeOptions} values={planToFormValues(plan)} />
          </ItemCard>
        ))}
      </Section>

      <Section title="Products" count={products.length}>
        <ItemCard>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a product</p>
          <InlineForm action={saveProductAction} submitLabel="Add product" className="flex flex-wrap items-end gap-3">
            <Field label="Name" htmlFor="new-product-name" className="w-full sm:w-44">
              <input id="new-product-name" name="name" required placeholder="e.g. Bottled water" className={inputClass} />
            </Field>
            <Field label="Category" htmlFor="new-product-category" className="w-36">
              <select id="new-product-category" name="category" defaultValue="WATER" required className={inputClass}>
                {PRODUCT_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Price (₱)" htmlFor="new-product-price" className="w-32">
              <input
                id="new-product-price"
                name="price"
                inputMode="decimal"
                required
                placeholder="0.00"
                className={inputClass}
              />
            </Field>
            <ActiveCheck id="new-product-active" />
          </InlineForm>
        </ItemCard>

        {products.map((product) => (
          <ItemCard key={product.id}>
            <InlineForm action={saveProductAction} submitLabel="Save product" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={product.id} />
              <Field label="Name" htmlFor={`product-name-${product.id}`} className="w-full sm:w-44">
                <input
                  id={`product-name-${product.id}`}
                  name="name"
                  required
                  defaultValue={product.name}
                  className={inputClass}
                />
              </Field>
              <Field label="Category" htmlFor={`product-category-${product.id}`} className="w-36">
                <select
                  id={`product-category-${product.id}`}
                  name="category"
                  defaultValue={product.category}
                  required
                  className={inputClass}
                >
                  {PRODUCT_CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Price (₱)" htmlFor={`product-price-${product.id}`} className="w-32">
                <input
                  id={`product-price-${product.id}`}
                  name="price"
                  inputMode="decimal"
                  required
                  defaultValue={centavosToPesoInput(product.priceCentavos)}
                  className={inputClass}
                />
              </Field>
              <ActiveCheck id={`product-active-${product.id}`} defaultChecked={product.active} />
            </InlineForm>
          </ItemCard>
        ))}
      </Section>

      <Section title="Staff accounts" count={staff.length}>
        <ItemCard>
          <p className="mb-3 text-sm font-semibold text-ink-900">Add a staff account</p>
          <InlineForm action={saveStaffAction} submitLabel="Add staff" className="flex flex-wrap items-end gap-3">
            <Field label="Name" htmlFor="new-staff-name" className="w-full sm:w-40">
              <input id="new-staff-name" name="name" required className={inputClass} />
            </Field>
            <Field label="Email" htmlFor="new-staff-email" className="w-full sm:w-52">
              <input id="new-staff-email" name="email" type="email" required autoComplete="off" className={inputClass} />
            </Field>
            <Field label="Temporary password" htmlFor="new-staff-password" hint="At least 8 characters" className="w-44">
              <input
                id="new-staff-password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
            <Field label="Role" htmlFor="new-staff-role" className="w-36">
              <select id="new-staff-role" name="role" defaultValue="FRONT_DESK" required className={inputClass}>
                <option value="FRONT_DESK">Front desk</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </Field>
            <ActiveCheck id="new-staff-active" />
          </InlineForm>
        </ItemCard>

        {staff.map((member) => (
          <ItemCard key={member.id}>
            <InlineForm action={saveStaffAction} submitLabel="Save staff" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={member.id} />
              <Field label="Name" htmlFor={`staff-name-${member.id}`} className="w-full sm:w-40">
                <input
                  id={`staff-name-${member.id}`}
                  name="name"
                  required
                  defaultValue={member.name}
                  className={inputClass}
                />
              </Field>
              <Field label="Email" htmlFor={`staff-email-${member.id}`} className="w-full sm:w-52">
                <input
                  id={`staff-email-${member.id}`}
                  name="email"
                  type="email"
                  required
                  autoComplete="off"
                  defaultValue={member.email}
                  className={inputClass}
                />
              </Field>
              <Field label="New password" htmlFor={`staff-password-${member.id}`} className="w-44">
                <input
                  id={`staff-password-${member.id}`}
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to keep"
                  className={inputClass}
                />
              </Field>
              <Field label="Role" htmlFor={`staff-role-${member.id}`} className="w-36">
                <select
                  id={`staff-role-${member.id}`}
                  name="role"
                  required
                  defaultValue={member.role}
                  className={inputClass}
                >
                  <option value="FRONT_DESK">{ROLE_LABELS.FRONT_DESK}</option>
                  <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
                </select>
              </Field>
              <ActiveCheck id={`staff-active-${member.id}`} defaultChecked={member.active} />
              {member.id === session.id ? (
                <p className="w-full text-xs text-ink-600">This is your account. You cannot deactivate or demote yourself.</p>
              ) : null}
            </InlineForm>
          </ItemCard>
        ))}
      </Section>

      <p className="text-xs leading-relaxed text-ink-600">
        Money values are entered in pesos with up to two decimals and stored as exact centavos. Times follow Manila time
        (UTC+8).
      </p>
    </div>
  );
}
