import "server-only";
import { prisma } from "@/lib/prisma";

export async function listProducts(shopId: string, opts: { activeOnly?: boolean } = {}) {
  return prisma.product.findMany({
    where: { shopId, ...(opts.activeOnly ? { isActive: true } : {}) },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    include: { _count: { select: { orderItems: true } } },
  });
}

/** অর্ডার ফর্মের প্রোডাক্ট ড্রপডাউনের জন্য হালকা লিস্ট */
export async function getProductOptions(shopId: string) {
  return prisma.product.findMany({
    where: { shopId, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, price: true, sku: true },
  });
}

export type ProductOption = Awaited<ReturnType<typeof getProductOptions>>[number];
