import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ProductsClient } from "@/components/admin/products-client";
import { getProductSettings } from "@/lib/admin";
import { requireAdminUser } from "@/lib/auth/page-guard";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  await requireAdminUser();
  const products = await getProductSettings();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Products"
        description="Items the front desk can add to a guest's bill, such as bottled water or snacks."
      />
      <ProductsClient products={products} />
    </div>
  );
}
