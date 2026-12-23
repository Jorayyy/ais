import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InlineForm } from "@/components/inline-form";
import { SearchSelect, type SearchSelectOption } from "@/components/search-select";
import {
  PageHeader,
  StatusPill,
  btnBrassClass,
  btnGhostClass,
  btnInfoClass,
  btnSuccessClass,
  btnWarnClass,
  inputClass,
  labelClass,
  selectClass,
} from "@/components/ui";
import {
  addDiscountAction,
  addPaymentAction,
  addProductAction,
  checkoutAction,
  extendStayAction,
  setLateCheckoutAction,
  voidFolioItemAction,
  voidPaymentAction,
} from "@/lib/actions/stays";
import { requireDeskUser } from "@/lib/auth/page-guard";
import { getActiveProducts, getStayDetail } from "@/lib/frontdesk";
import {
  FOLIO_KIND_LABELS,
  ID_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  PRODUCT_CATEGORY_LABELS,
  RATE_PLAN_KIND_LABELS,
} from "@/lib/labels";
import { formatCentavos } from "@/lib/money";
import { balanceDue, pendingLateCheckout, summarizeFolio } from "@/lib/rates/engine";
import { formatPhtDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Stay folio" };

const smallDanger =
  "inline-flex h-9 items-center justify-center rounded-lg border border-danger-700/45 bg-danger-700/10 px-3 text-xs font-semibold text-danger-700 transition-colors hover:bg-danger-700/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-700 disabled:opacity-60";

export default async function StayPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireDeskUser();
  const isAdmin = session.role === "ADMIN";

  const { id } = await params;
  const stay = await getStayDetail(id);
  if (!stay) notFound();
  const products = await getActiveProducts();

  const isOpen = stay.status === "CHECKED_IN";
  const now = new Date();
  const summary = summarizeFolio(stay.folioItems);
  const paid = stay.payments.filter((payment) => !payment.voidedAt).reduce((sum, payment) => sum + payment.amountCentavos, 0);
  const pendingLate = isOpen
    ? pendingLateCheckout({
        stayId: stay.id,
        expectedCheckOutAt: stay.expectedCheckOutAt,
        asOf: now,
        ratePlan: stay.ratePlan,
        rateBlock: stay.rateBlock,
        folioItems: stay.folioItems,
      })
    : null;
  const late = pendingLate?.quote ?? null;
  const pendingLateFee = pendingLate?.feeCentavos ?? 0;
  const total = summary.totalCentavos + pendingLateFee;
  const balance = balanceDue(total, stay.payments);
  const hourlyRate = late?.hourlyRateCentavos ?? 0;
  const hasLateCharge = stay.folioItems.some((item) => item.kind === "LATE_CHECKOUT" && !item.voidedAt);
  const activeBlocks = stay.ratePlan.blocks.filter((block) => block.active);
  const productOptions: SearchSelectOption[] = products.map((product) => ({
    value: product.id,
    label: product.name,
    description: PRODUCT_CATEGORY_LABELS[product.category],
    badge: { label: formatCentavos(product.priceCentavos), tone: "neutral" },
    keywords: `${product.name} ${product.category}`,
  }));
  const extendBlockOptions: SearchSelectOption[] = activeBlocks.map((block) => ({
    value: block.id,
    label: block.label,
    description: `Extends by ${block.hours} ${block.hours === 1 ? "hour" : "hours"}`,
    badge: { label: formatCentavos(block.priceCentavos), tone: "neutral" },
    keywords: `${block.label} ${block.hours} hours ${formatCentavos(block.priceCentavos)}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={stay.guest.fullName}
        description={`Room ${stay.room.number} · ${stay.room.roomType.name} · ${stay.code}${stay.reservation ? ` · from reservation ${stay.reservation.code}` : " · walk-in"}`}
        actions={
          <>
            <Link href="/dashboard" className={btnGhostClass}>
              Room board
            </Link>
            {!isOpen ? (
              <Link href={`/stays/${stay.id}/receipt`} className={btnBrassClass}>
                View receipt
              </Link>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <StatusPill
          status={isOpen ? "OCCUPIED" : "AVAILABLE"}
          label={isOpen ? "Checked in" : "Checked out"}
        />
        <span className="text-sm text-ink-600">
          {isOpen
            ? `Expected out ${formatPhtDateTime(stay.expectedCheckOutAt)}`
            : `Checked out ${stay.checkedOutAt ? formatPhtDateTime(stay.checkedOutAt) : ""}${stay.checkedOutBy ? ` by ${stay.checkedOutBy.name}` : ""}`}
        </span>
      </div>

      <section aria-label="Folio totals" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Charges</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatCentavos(total)}</p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Paid</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatCentavos(paid)}</p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Balance</p>
          <p className={`mt-1 font-display text-2xl font-bold ${balance > 0 ? "text-danger-700" : "text-ink-900"}`}>
            {formatCentavos(balance)}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-900/10 bg-cream-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-[0.06em] text-ink-600 uppercase">Discounts</p>
          <p className="mt-1 font-display text-2xl font-bold text-ink-900">{formatCentavos(summary.discountsCentavos)}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-ink-900">Folio charges</h2>
            <ul className="mt-2 divide-y divide-navy-900/10">
              {stay.folioItems.map((item) => (
                <li
                  key={item.id}
                  className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between ${item.voidedAt ? "opacity-55" : ""}`}
                >
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold text-ink-900 ${item.voidedAt ? "line-through" : ""}`}>
                      {item.description}
                      {item.voidedAt ? (
                        <span className="ml-2 rounded-full border border-danger-700/35 bg-danger-700/10 px-2 py-0.5 text-[0.65rem] font-bold tracking-wide text-danger-700 uppercase">
                          Voided
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-600">
                      {FOLIO_KIND_LABELS[item.kind]} · {item.qty} × {formatCentavos(item.unitPriceCentavos)} ·{" "}
                      {item.createdBy.name} · {formatPhtDateTime(item.createdAt)}
                    </p>
                    {item.voidedAt ? (
                      <p className="text-xs text-danger-700">
                        Voided by {item.voidedBy?.name ?? "admin"} · {formatPhtDateTime(item.voidedAt)}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                    <span
                      className={`text-sm font-bold whitespace-nowrap ${item.amountCentavos < 0 ? "text-brass-700" : "text-ink-900"}`}
                    >
                      {formatCentavos(item.amountCentavos)}
                    </span>
                    {isOpen && isAdmin && !item.voidedAt ? (
                      <InlineForm
                        action={voidFolioItemAction}
                        submitLabel="Void"
                        buttonClassName={smallDanger}
                        confirm="Void this charge? The folio total will change."
                      >
                        <input type="hidden" name="itemId" value={item.id} />
                      </InlineForm>
                    ) : null}
                  </div>
                </li>
              ))}
              {pendingLateFee > 0 && late ? (
                <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-900">Late check-out (due at check-out)</p>
                    <p className="mt-0.5 text-xs text-ink-600">
                      {late.billableHours} {late.billableHours === 1 ? "hour" : "hours"} past{" "}
                      {formatPhtDateTime(stay.expectedCheckOutAt)} · {formatCentavos(late.hourlyRateCentavos)} per started
                      hour
                    </p>
                  </div>
                  <span className="text-sm font-bold whitespace-nowrap text-ink-900">{formatCentavos(pendingLateFee)}</span>
                </li>
              ) : null}
            </ul>

            {isOpen && products.length > 0 ? (
              <div className="mt-4 border-t border-navy-900/10 pt-4">
                <h3 className="text-sm font-semibold text-ink-900">Add an item</h3>
                <InlineForm
                  action={addProductAction}
                  submitLabel="Add to folio"
                  buttonClassName={btnInfoClass}
                  className="mt-2 flex flex-wrap items-end gap-3"
                >
                  <input type="hidden" name="stayId" value={stay.id} />
                  <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                    <label htmlFor="productId" className={labelClass}>
                      Product
                    </label>
                    <SearchSelect
                      id="productId"
                      name="productId"
                      required
                      options={productOptions}
                      placeholder="Select a product"
                      searchPlaceholder="Search products"
                    />
                  </div>
                  <div className="flex w-24 flex-col gap-1">
                    <label htmlFor="productQty" className={labelClass}>
                      Qty
                    </label>
                    <input
                      id="productQty"
                      name="qty"
                      type="number"
                      min={1}
                      max={99}
                      defaultValue={1}
                      required
                      className={inputClass}
                    />
                  </div>
                </InlineForm>
              </div>
            ) : null}
            {isOpen && products.length === 0 ? (
              <p className="mt-4 border-t border-navy-900/10 pt-4 text-sm text-ink-600">
                No products set up yet. An administrator can add water, snacks, and toiletries in Settings.
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-ink-900">Payments</h2>
            {stay.payments.length === 0 ? (
              <p className="mt-2 text-sm text-ink-600">No payments recorded yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-navy-900/10">
                {stay.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between ${payment.voidedAt ? "opacity-55" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-900">
                        {PAYMENT_METHOD_LABELS[payment.method]}
                        {payment.reference ? ` · ${payment.reference}` : ""}
                        {payment.voidedAt ? (
                          <span className="ml-2 rounded-full border border-danger-700/35 bg-danger-700/10 px-2 py-0.5 text-[0.65rem] font-bold tracking-wide text-danger-700 uppercase">
                            Voided
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-600">
                        Received by {payment.receivedBy.name} · {formatPhtDateTime(payment.paidAt)}
                        {payment.changeCentavos ? ` · change ${formatCentavos(payment.changeCentavos)}` : ""}
                      </p>
                      {payment.voidedAt ? (
                        <p className="text-xs text-danger-700">
                          Voided by {payment.voidedBy?.name ?? "admin"}
                          {payment.voidReason ? `: ${payment.voidReason}` : ""}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                      <span className="text-sm font-bold text-ink-900">{formatCentavos(payment.amountCentavos)}</span>
                      {isAdmin && !payment.voidedAt ? (
                        <InlineForm
                          action={voidPaymentAction}
                          submitLabel="Void"
                          buttonClassName={smallDanger}
                          confirm="Void this payment?"
                          className="flex flex-wrap items-center gap-2"
                        >
                          <input type="hidden" name="paymentId" value={payment.id} />
                          <label htmlFor={`void-${payment.id}`} className="sr-only">
                            Void reason
                          </label>
                          <input
                            id={`void-${payment.id}`}
                            name="reason"
                            placeholder="Void reason"
                            required
                            className="h-9 w-36 rounded-lg border-[1.5px] border-navy-900/30 bg-cream-50 px-2.5 text-xs text-ink-900 outline-none focus:border-brass-700 focus:ring-2 focus:ring-brass-400/40"
                          />
                        </InlineForm>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {isOpen && balance > 0 ? (
              <div className="mt-4 border-t border-navy-900/10 pt-4">
                <h3 className="text-sm font-semibold text-ink-900">Record a payment</h3>
                <InlineForm
                  action={addPaymentAction}
                  submitLabel="Record payment"
                  buttonClassName={btnSuccessClass}
                  className="mt-2 flex flex-wrap items-end gap-3"
                >
                  <input type="hidden" name="stayId" value={stay.id} />
                  <div className="flex flex-col gap-1">
                    <label htmlFor="payMethod" className={labelClass}>
                      Method
                    </label>
                    <select id="payMethod" name="method" required className={`${selectClass} w-44`}>
                      {PAYMENT_METHOD_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="payAmount" className={labelClass}>
                      Amount (₱)
                    </label>
                    <input
                      id="payAmount"
                      name="amount"
                      inputMode="decimal"
                      placeholder={(balance / 100).toFixed(2)}
                      className={`${inputClass} w-36`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="payTendered" className={labelClass}>
                      Cash received (₱)
                    </label>
                    <input
                      id="payTendered"
                      name="tendered"
                      inputMode="decimal"
                      placeholder="Cash only"
                      className={`${inputClass} w-36`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="payReference" className={labelClass}>
                      Reference
                    </label>
                    <input
                      id="payReference"
                      name="reference"
                      placeholder="GCash ref, OR no."
                      className={`${inputClass} w-40`}
                    />
                  </div>
                </InlineForm>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  Leave amount empty to collect the full {formatCentavos(balance)} balance. For cash, enter what the guest
                  handed over to compute change.
                </p>
              </div>
            ) : null}
          </section>

          {isOpen ? (
            <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
              <h2 className="font-display text-xl font-bold text-ink-900">Extend the stay</h2>
              <p className="mt-1 text-sm text-ink-600">
                Adds a charge now and moves check-out later. The room must be free after the extension.
              </p>
              {activeBlocks.length > 0 ? (
                <InlineForm
                  action={extendStayAction}
                  submitLabel="Extend stay"
                  buttonClassName={btnWarnClass}
                  className="mt-3 flex flex-wrap items-end gap-3"
                >
                  <input type="hidden" name="stayId" value={stay.id} />
                  <div className="flex w-full flex-col gap-1 sm:w-72">
                    <label htmlFor="extendBlock" className={labelClass}>
                      Rate block
                    </label>
                    <SearchSelect
                      id="extendBlock"
                      name="rateBlockId"
                      required
                      options={extendBlockOptions}
                      placeholder="Select a rate block"
                      searchPlaceholder="Search rate blocks"
                    />
                  </div>
                </InlineForm>
              ) : (
                <p className="mt-3 text-sm text-ink-600">No active blocks on this rate plan.</p>
              )}

              {isAdmin ? (
                <div className="mt-4 border-t border-brass-700/20 pt-4">
                  <h3 className="text-sm font-semibold text-ink-900">Admin: custom extension</h3>
                  <InlineForm
                    action={extendStayAction}
                    submitLabel="Add custom extension"
                    buttonClassName={btnWarnClass}
                    className="mt-2 flex flex-wrap items-end gap-3"
                  >
                    <input type="hidden" name="stayId" value={stay.id} />
                    <div className="flex flex-col gap-1">
                      <label htmlFor="customHours" className={labelClass}>
                        Hours
                      </label>
                      <input
                        id="customHours"
                        name="customHours"
                        type="number"
                        min={1}
                        max={72}
                        required
                        className={`${inputClass} w-24`}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="customAmount" className={labelClass}>
                        Amount (₱)
                      </label>
                      <input
                        id="customAmount"
                        name="customAmount"
                        inputMode="decimal"
                        required
                        className={`${inputClass} w-32`}
                      />
                    </div>
                    <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                      <label htmlFor="customReason" className={labelClass}>
                        Reason
                      </label>
                      <input id="customReason" name="reason" required className={inputClass} />
                    </div>
                  </InlineForm>
                </div>
              ) : null}
            </section>
          ) : null}

          {isOpen ? (
            <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
              <h2 className="font-display text-xl font-bold text-ink-900">Late check-out</h2>
              {late ? (
                <p className="mt-2 text-sm text-ink-600">
                  {late.lateMinutes <= 0
                    ? `Not yet past check-out. Grace period is ${late.graceMinutes} minutes.`
                    : late.billableHours === 0
                      ? `${late.lateMinutes} min past check-out, still inside the ${late.graceMinutes}-minute grace period.`
                      : `${late.lateMinutes} min past check-out. Billable: ${late.billableHours} ${late.billableHours === 1 ? "hour" : "hours"} × ${formatCentavos(late.hourlyRateCentavos)} = ${formatCentavos(late.feeCentavos)}.`}
                </p>
              ) : null}
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                At check-out, any late time past the grace period is charged automatically at {formatCentavos(hourlyRate)} per
                started hour{hasLateCharge ? ". A late check-out charge is already on the folio." : "."}
              </p>
              {isAdmin ? (
                <div className="mt-4 border-t border-brass-700/20 pt-4">
                  <h3 className="text-sm font-semibold text-ink-900">Admin: override late check-out charge</h3>
                  <InlineForm
                    action={setLateCheckoutAction}
                    submitLabel="Set late check-out charge"
                    buttonClassName={btnWarnClass}
                    className="mt-2 flex flex-wrap items-end gap-3"
                  >
                    <input type="hidden" name="stayId" value={stay.id} />
                    <div className="flex flex-col gap-1">
                      <label htmlFor="lateAmount" className={labelClass}>
                        Amount (₱)
                      </label>
                      <input
                        id="lateAmount"
                        name="amount"
                        inputMode="decimal"
                        required
                        className={`${inputClass} w-32`}
                      />
                    </div>
                    <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                      <label htmlFor="lateReason" className={labelClass}>
                        Reason
                      </label>
                      <input id="lateReason" name="reason" required className={inputClass} />
                    </div>
                  </InlineForm>
                  <p className="mt-1 text-xs text-ink-600">Replaces any existing late check-out charge on this folio.</p>
                </div>
              ) : null}
            </section>
          ) : null}

          {isOpen && isAdmin ? (
            <section className="rounded-2xl border border-brass-700/25 bg-brass-200/25 p-4 sm:p-5">
              <h2 className="font-display text-xl font-bold text-ink-900">Admin: discount</h2>
              <InlineForm
                action={addDiscountAction}
                submitLabel="Add discount"
                buttonClassName={btnInfoClass}
                className="mt-3 flex flex-wrap items-end gap-3"
              >
                <input type="hidden" name="stayId" value={stay.id} />
                <div className="flex flex-col gap-1">
                  <label htmlFor="discountAmount" className={labelClass}>
                    Amount (₱)
                  </label>
                  <input
                    id="discountAmount"
                    name="amount"
                    inputMode="decimal"
                    required
                    className={`${inputClass} w-32`}
                  />
                </div>
                <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                  <label htmlFor="discountReason" className={labelClass}>
                    Reason
                  </label>
                  <input id="discountReason" name="reason" required className={inputClass} />
                </div>
              </InlineForm>
            </section>
          ) : null}

          {isOpen ? (
            <section className="rounded-2xl border border-navy-900/15 bg-navy-950 p-4 text-cream-50 sm:p-5">
              <h2 className="font-display text-xl font-bold">Check out</h2>
              <p className="mt-1 text-sm text-cream-100/80">
                {balance > 0
                  ? `Balance is ${formatCentavos(balance)}. Settle it above before checking out.`
                  : "Balance is settled. Checking out clears the room hold and sends the room to housekeeping."}
              </p>
              <InlineForm
                key={`checkout-${balance}`}
                action={checkoutAction}
                submitLabel="Check out guest"
                buttonClassName={`${btnBrassClass} mt-3`}
                confirm={`Check out ${stay.guest.fullName} from room ${stay.room.number}?`}
              >
                <input type="hidden" name="stayId" value={stay.id} />
              </InlineForm>
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-6">
          <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-ink-900">Guest</h2>
            <dl className="mt-2 flex flex-col gap-1.5 text-sm">
              <div>
                <dt className="text-xs text-ink-600">Mobile</dt>
                <dd className="font-semibold text-ink-900">{stay.guest.mobile}</dd>
              </div>
              {stay.guest.idType ? (
                <div>
                  <dt className="text-xs text-ink-600">ID</dt>
                  <dd className="font-semibold text-ink-900">
                    {ID_TYPE_LABELS[stay.guest.idType]} · {stay.guest.idNumber ?? "no number"}
                  </dd>
                </div>
              ) : null}
              {stay.guest.plateNumber ? (
                <div>
                  <dt className="text-xs text-ink-600">Plate number</dt>
                  <dd className="font-semibold text-ink-900">{stay.guest.plateNumber}</dd>
                </div>
              ) : null}
              {stay.notes ? (
                <div>
                  <dt className="text-xs text-ink-600">Notes</dt>
                  <dd className="text-ink-900">{stay.notes}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5">
            <h2 className="font-display text-xl font-bold text-ink-900">Stay details</h2>
            <dl className="mt-2 flex flex-col gap-1.5 text-sm">
              <div>
                <dt className="text-xs text-ink-600">Room</dt>
                <dd className="font-semibold text-ink-900">
                  Room {stay.room.number} · {stay.room.roomType.name} · up to {stay.room.roomType.capacity} guests
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-600">Rate plan</dt>
                <dd className="font-semibold text-ink-900">
                  {stay.ratePlan.name} ({RATE_PLAN_KIND_LABELS[stay.ratePlan.kind]})
                  {stay.rateBlock ? ` · ${stay.rateBlock.label}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-600">Rate</dt>
                <dd className="font-semibold text-ink-900">
                  {formatCentavos(stay.baseRateCentavos)} per block
                  {stay.rateSource === "MANUAL_OVERRIDE" ? (
                    <span className="block text-xs font-semibold text-brass-700">
                      Manual override{stay.standardRateCentavos !== null ? ` (standard ${formatCentavos(stay.standardRateCentavos)})` : ""}
                      {stay.overriddenBy ? ` by ${stay.overriddenBy.name}` : ""}
                      {stay.overrideReason ? `: ${stay.overrideReason}` : ""}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-600">Guests</dt>
                <dd className="font-semibold text-ink-900">
                  {stay.adults} adult{stay.adults === 1 ? "" : "s"}
                  {stay.children > 0 ? `, ${stay.children} child${stay.children === 1 ? "" : "ren"}` : ""}
                  {stay.extraBeds > 0 ? `, ${stay.extraBeds} extra bed${stay.extraBeds === 1 ? "" : "s"}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-600">Checked in</dt>
                <dd className="font-semibold text-ink-900">
                  {formatPhtDateTime(stay.checkInAt)} · by {stay.createdBy.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-600">Expected check-out</dt>
                <dd className="font-semibold text-ink-900">{formatPhtDateTime(stay.expectedCheckOutAt)}</dd>
              </div>
              {stay.checkedOutAt ? (
                <div>
                  <dt className="text-xs text-ink-600">Checked out</dt>
                  <dd className="font-semibold text-ink-900">
                    {formatPhtDateTime(stay.checkedOutAt)}
                    {stay.checkedOutBy ? ` · by ${stay.checkedOutBy.name}` : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
