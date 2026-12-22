"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { saveRatePlanAction } from "@/lib/actions/settings";
import type { FormState } from "@/lib/actions/common";
import { ErrorBox, Field, btnGhostClass, btnInfoClass, btnPrimaryClass, inputClass, selectClass } from "./ui";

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
  hours: string;
  price: string;
}

let rowKey = 0;
function emptyRow(): BlockRow {
  rowKey += 1;
  return { key: rowKey, hours: "", price: "" };
}

export function RatePlanForm({
  values,
  roomTypes,
  onSaved,
  onCancel,
}: {
  values: RatePlanFormValues;
  roomTypes: { id: string; name: string }[];
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const editing = Boolean(values.id);
  const prefix = editing ? `plan-${values.id}` : "plan-new";
  const [kind, setKind] = useState(values.kind);
  const [rows, setRows] = useState<BlockRow[]>(() => {
    const initial = values.blocks
      .filter((block) => block.active)
      .map((block) => {
        rowKey += 1;
        return { key: rowKey, hours: String(block.hours), price: block.price };
      });
    return initial.length > 0 ? initial : [emptyRow()];
  });
  const [state, formAction, pending] = useActionState(saveRatePlanAction, {} as FormState);
  const handled = useRef<FormState | null>(null);
  const errors = state.fieldErrors ? Object.values(state.fieldErrors) : [];

  useEffect(() => {
    if (state.savedAt && handled.current !== state) {
      handled.current = state;
      onSaved();
    }
  }, [state, onSaved]);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      {state.formError ? <ErrorBox>{state.formError}</ErrorBox> : null}
      {errors.length > 0 ? (
        <ul
          role="alert"
          className="list-inside list-disc rounded-xl border border-danger-700/25 bg-danger-700/8 px-3.5 py-2.5 text-sm font-medium text-danger-700"
        >
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-ink-900">Plan details</p>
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
              className={selectClass}
            >
              {roomTypes.map((roomType) => (
                <option key={roomType.id} value={roomType.id}>
                  {roomType.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Plan type" htmlFor={`${prefix}-kind`} className="w-full sm:w-36">
            <select
              id={`${prefix}-kind`}
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as RatePlanFormValues["kind"])}
              className={selectClass}
            >
              <option value="OVERNIGHT">Overnight</option>
              <option value="HOURLY">Hourly</option>
              <option value="PROMO">Promo</option>
            </select>
          </Field>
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
      </div>

      <div className="flex flex-col gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-900">Rates</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-600">
            Each row is a bookable length of stay and its price in pesos. Removing a row stops offering that length.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="flex flex-wrap items-end gap-2 rounded-xl border border-navy-900/10 bg-cream-100/60 p-3"
            >
              <Field label="Hours" htmlFor={`${prefix}-hours-${row.key}`} className="w-24">
                <input
                  id={`${prefix}-hours-${row.key}`}
                  name="blockHours"
                  type="number"
                  min={1}
                  max={kind === "HOURLY" ? 23 : 720}
                  required
                  value={row.hours}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) => (item.key === row.key ? { ...item, hours: event.target.value } : item)),
                    )
                  }
                  className={inputClass}
                />
              </Field>
              <Field label="Price (₱)" htmlFor={`${prefix}-price-${row.key}`} className="w-36">
                <input
                  id={`${prefix}-price-${row.key}`}
                  name="blockPrice"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={row.price}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((item) => (item.key === row.key ? { ...item, price: event.target.value } : item)),
                    )
                  }
                  className={inputClass}
                />
              </Field>
              <button
                type="button"
                disabled={rows.length === 1}
                onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                className={`${btnGhostClass} px-3`}
                aria-label={`Remove rate ${index + 1}`}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div>
          <button type="button" onClick={() => setRows((current) => [...current, emptyRow()])} className={btnInfoClass}>
            Add another rate
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-ink-900">Time rules</p>
        <div className="flex flex-wrap items-end gap-3">
          {kind !== "HOURLY" ? (
            <Field label="Fixed check-out (HH:mm)" htmlFor={`${prefix}-checkOutTime`} className="w-40">
              <input
                id={`${prefix}-checkOutTime`}
                name="checkOutTime"
                type="time"
                defaultValue={values.checkOutTime}
                className={inputClass}
              />
            </Field>
          ) : null}
          <Field label="Grace period (minutes)" htmlFor={`${prefix}-grace`} className="w-36">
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
          <Field label="Late checkout per hour (₱)" htmlFor={`${prefix}-late`} className="w-44">
            <input
              id={`${prefix}-late`}
              name="lateCheckoutHourly"
              inputMode="decimal"
              defaultValue={values.lateCheckoutHourly}
              className={inputClass}
            />
          </Field>
        </div>
        <p className="text-xs leading-relaxed text-ink-600">
          Leave fixed check-out blank to use the rate hours. Leave late checkout per hour blank to charge the rate
          divided by its hours.
        </p>
        {kind === "PROMO" ? (
          <div className="flex flex-wrap items-end gap-3">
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
          </div>
        ) : null}
        <p className="text-xs text-ink-600">Times follow Manila time (UTC+8).</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={editing ? btnPrimaryClass : btnInfoClass}
        >
          {pending ? "Saving…" : editing ? "Save rate plan" : "Add rate plan"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className={btnGhostClass}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
