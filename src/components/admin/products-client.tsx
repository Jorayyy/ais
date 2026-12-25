"use client";

import { useState } from "react";
import type { getProductSettings } from "@/lib/admin";
import { saveProductAction } from "@/lib/actions/settings";
import { PRODUCT_CATEGORY_LABELS, PRODUCT_CATEGORY_OPTIONS } from "@/lib/labels";
import { centavosToPesoInput, formatCentavos } from "@/lib/money";
import { Field, btnInfoClass, inputClass, selectClass } from "@/components/ui";
import { ActiveCheck, ActivePill, EditorForm, EmptyNote, Row, Toast, panelClass, useToast } from "./editor";

type ProductsData = Awaited<ReturnType<typeof getProductSettings>>;

function ProductFields({ prefix, product }: { prefix: string; product?: ProductsData[number] }) {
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

export function ProductsClient({ products }: { products: ProductsData }) {
  const { toast, showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className={panelClass}>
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
            const isEditing = editingId === product.id;
            return (
              <Row
                key={product.id}
                editing={isEditing}
                onEdit={() => setEditingId(product.id)}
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
                    onSaved={() => {
                      setEditingId(null);
                      showToast(`${product.name} updated`);
                    }}
                    onCancel={() => setEditingId(null)}
                  >
                    <ProductFields prefix={`product-${product.id}`} product={product} />
                  </EditorForm>
                }
              />
            );
          })}
        </ul>
      )}

      <Toast toast={toast} />
    </div>
  );
}
