"use client";

import { saveHotelSettingsAction } from "@/lib/actions/settings";
import type { getHotelDetails } from "@/lib/frontdesk";
import { Field, inputClass } from "@/components/ui";
import { EditorForm, Toast, useToast } from "./editor";

type HotelDetails = Awaited<ReturnType<typeof getHotelDetails>>;

export function HotelClient({ hotel }: { hotel: HotelDetails }) {
  const { toast, showToast } = useToast();

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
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
      <p className="text-xs leading-relaxed text-ink-600">
        Money values are entered in pesos with up to two decimals and stored as exact centavos. Times follow Manila time
        (UTC+8).
      </p>
      <Toast toast={toast} />
    </div>
  );
}
