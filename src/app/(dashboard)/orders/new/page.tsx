import type { Metadata } from "next";
import { requireShop } from "@/server/dal";
import { getProductOptions } from "@/server/queries/products";
import { PageHeader } from "@/components/shared/page-header";
import { OrderForm } from "@/components/orders/order-form";

export const metadata: Metadata = { title: "নতুন অর্ডার" };

export default async function NewOrderPage() {
  const { shopId } = await requireShop();
  const products = await getProductOptions(shopId);

  return (
    <>
      <PageHeader
        title="নতুন অর্ডার"
        description="ফোন নম্বর দিলেই কাস্টমারের আগের অর্ডার আর ফেরতের ইতিহাস দেখা যাবে"
      />
      <OrderForm products={products} />
    </>
  );
}
