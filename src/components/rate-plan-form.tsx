"use client";

import { useActionState, useState } from "react";
import { saveRatePlanAction } from "@/lib/actions/settings";
import { ErrorBox, Field, btnBrassClass, btnGhostClass, inputClass, labelClass } from "./ui";

export interface RatePlanFormValues {
  id?: string;
  roomTypeId: string;
  name: string;
  kind: "HOURLY" | "OVERNIGHT" | "PROMO";
  description: string;
  checkOutTime: string;
  graceMinutes: number;
  lateCheckoutHourly: string;
  validFrom: string;
  validUntil: string;
  active: boolean;
  blocks: { label: string; hours: number; price: string; active: boolean }[];
}

interface BlockRow {
  key: number;
  label: string;
  hours: string;
  price: string;
  active: boolean;
}

let rowKey = 0;
function nextKey() {
  rowKey += 1;
  return rowKey;
}

export function RatePlanForm({
  values,
  roomTypes,
}: {
  values: RatePlanFormValues;
  roomTypes: { id: string; name: string }[];
}) {
  const prefix = values.id ? `plan-${values.id}` : "plan-new";
  const [kind, setKind] = useState(values.kind);
  const [rows, setRows] = useState<BlockRow[]>(() =>
    values.blocks.length > 0
      ? values.blocks.map((block) => ({
          key: nextKey(),
          label: block.label,
          hours: String(block.hours),
          price: block.price,
          active: block.active,
        }))
      : [{ key: nextKey(), label: "", hours: "", price: "", active: true }],
  );
  const [state, formAction, pending] = useActionState(saveRatePlanAction, {});
  const errors = state.fieldErrors ? Object.values(state.fieldErrors) : [];

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      {state.formError ? <ErrorBox>{state.formError}</ErrorBox> : null}
      {errors.length > 0 ? (
        <ul className="list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <Field label="Plan name" htmlFor={`${prefix}-name`} className="w-full sm:w-44">
          <input
            id={`${prefix}-name`}
            name="name"
            required
            defaultValue={values.name}
            placeholder="e.g. Overnight"
            className={inputClass}
          />
        </Field>
        <Field label="Room type" htmlFor={`${prefix}-roomTypeId`} className="w-full sm:w-40">
          <select
            id={`${prefix}-roomTypeId`}
            name="roomTypeId"
            required
            defaultValue={values.roomTypeId}
            className={inputClass}
          >
            {roomTypes.map((roomType) => (
              <option key={roomType.id} value={roomType.id}>
                {roomType.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kind" htmlFor={`${prefix}-kind`} className="w-full sm:w-36">
          <select
            id={`${prefix}-kind`}
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as RatePlanFormValues["kind"])}
            className={inputClass}
          >
            <option value="HOURLY">Hourly</option>
            <option value="OVERNIGHT">Overnight</option>
            <option value="PROMO">Promo</option>
          </select>
        </Field>
        {kind !== "HOURLY" ? (
          <Field
            label="Fixed check-out (HH:mm)"
            htmlFor={`${prefix}-checkOutTime`}
            hint="Blank = block hours"
            className="w-36"
          >
            <input
              id={`${prefix}-checkOutTime`}
              name="checkOutTime"
              type="time"
              defaultValue={values.checkOutTime}
              className={inputClass}
            />
          </Field>
        ) : null}
        <Field label="Grace (min)" htmlFor={`${prefix}-grace`} className="w-28">
          <input
            id={`${prefix}-grace`}
            name="graceMinutes"
            type="number"
            min={0}
            max={240}
            defaultValue={values.graceMinutes}
            className={inputClass}
          />
        </Field>
        <Field label="Late hour (₱)" htmlFor={`${prefix}-late`} hint="Blank = block ÷ hours" className="w-32">
          <input
            id={`${prefix}-late`}
            name="lateCheckoutHourly"
            inputMode="decimal"
            defaultValue={values.lateCheckoutHourly}
            className={inputClass}
          />
        </Field>
        {kind === "PROMO" ? (
          <>
            <Field label="Valid from" htmlFor={`${prefix}-validFrom`} className="w-full sm:w-52">
              <input
                id={`${prefix}-validFrom`}
                name="validFrom"
                type="datetime-local"
                defaultValue={values.validFrom}
                className={inputClass}
              />
            </Field>
            <Field label="Valid until" htmlFor={`${prefix}-validUntil`} className="w-full sm:w-52">
              <input
                id={`${prefix}-validUntil`}
                name="validUntil"
                type="datetime-local"
                defaultValue={values.validUntil}
                className={inputClass}
              />
            </Field>
          </>
        ) : null}
        <label className="flex h-11 items-center gap-2 text-sm font-semibold text-ink-900">
          <input type="checkbox" name="active" defaultChecked={values.active} className="size-4 accent-navy-900" />
          Active
        </label>
      </div>

      <Field label="Description" htmlFor={`${prefix}-description`}>
        <input
          id={`${prefix}-description`}
          name="description"
          defaultValue={values.description}
          className={inputClass}
        />
      </Field>

      <div>
        <p className={labelClass}>Rate blocks</p>
        <div className="mt-2 flex flex-col gap-2">
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="flex flex-wrap items-end gap-2 rounded-xl border border-navy-900/10 bg-cream-100/60 p-3"
            >
              <div className="flex w-full flex-col gap-1 sm:w-36">
                <label htmlFor={`${prefix}-label-${row.key}`} className="text-xs font-semibold text-ink-600">
                  Label
                </label>
                <input
                  id={`${prefix}-label-${row.key}`}
                  name="blockLabel"
                  value={row.label}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) => (item.key === row.key ? { ...item, label: event.target.value } : item)),
                    )
                  }
                  placeholder={index === 0 ? "3 Hours" : "Block label"}
                  className={inputClass}
                />
              </div>
              <div className="flex w-24 flex-col gap-1">
                <label htmlFor={`${prefix}-hours-${row.key}`} className="text-xs font-semibold text-ink-600">
                  Hours
                </label>
                <input
                  id={`${prefix}-hours-${row.key}`}
                  name="blockHours"
                  type="number"
                  min={1}
                  value={row.hours}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) => (item.key === row.key ? { ...item, hours: event.target.value } : item)),
                    )
                  }
                  className={inputClass}
                />
              </div>
              <div className="flex w-32 flex-col gap-1">
                <label htmlFor={`${prefix}-price-${row.key}`} className="text-xs font-semibold text-ink-600">
                  Price (₱)
                </label>
                <input
                  id={`${prefix}-price-${row.key}`}
                  name="blockPrice"
                  inputMode="decimal"
                  value={row.price}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) => (item.key === row.key ? { ...item, price: event.target.value } : item)),
                    )
                  }
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${prefix}-active-${row.key}`} className="text-xs font-semibold text-ink-600">
                  Status
                </label>
                <select
                  id={`${prefix}-active-${row.key}`}
                  name="blockActive"
                  value={row.active ? "on" : "off"}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) =>
                        item.key === row.key ? { ...item, active: event.target.value === "on" } : item,
                      ),
                    )
                  }
                  className={`${inputClass} w-28`}
                >
                  <option value="on">Active</option>
                  <option value="off">Inactive</option>
                </select>
              </div>
              <button
                type="button"
                disabled={rows.length === 1}
                onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                className={`${btnGhostClass} h-11 px-3`}
                aria-label={`Remove block ${index + 1}`}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setRows((current) => [...current, { key: nextKey(), label: "", hours: "", price: "", active: true }])
          }
          className={`${btnGhostClass} mt-2`}
        >
          Add block
        </button>
        <p className="mt-1 text-xs text-ink-600">
          Blocks are matched by hours when saving. To change the length of an existing block, mark it inactive and add a
          new block.
        </p>
      </div>

      <div>
        <button type="submit" disabled={pending} aria-busy={pending} className={btnBrassClass}>
          {pending ? "Saving…" : values.id ? "Save rate plan" : "Create rate plan"}
        </button>
      </div>
    </form>
  );
}
