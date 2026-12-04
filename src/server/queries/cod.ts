import "server-only";
import { prisma } from "@/lib/prisma";
import { startOfDhakaMonth } from "@/lib/dates";
import { FINAL_SHIPMENT_STATUSES } from "@/server/couriers/status-map";
import type { CourierProvider } from "@/generated/prisma/enums";

/**
 * COD হিসাব:
 * - পথে আছে: বুক হয়েছে কিন্তু এখনো ডেলিভারি/ফেরত হয়নি → কুরিয়ার এই টাকা তুলবে
 * - কুরিয়ারের কাছে আটকে: ডেলিভারি হয়ে গেছে, টাকা তোলা হয়েছে, কিন্তু মার্চেন্টকে দেয়নি
 * - হাতে পেয়েছেন: CodPayout রেকর্ড
 */
export async function getCodSummary(shopId: string) {
  const [inTransit, unpaid, received, receivedThisMonth] = await Promise.all([
    prisma.shipment.aggregate({
      where: { shopId, status: { notIn: FINAL_SHIPMENT_STATUSES } },
      _sum: { codAmount: true },
      _count: { _all: true },
    }),
    prisma.shipment.aggregate({
      where: { shopId, status: { in: ["DELIVERED", "PARTIAL_DELIVERED"] }, payoutId: null },
      _sum: { collectedAmount: true, courierFee: true },
      _count: { _all: true },
    }),
    prisma.codPayout.aggregate({ where: { shopId }, _sum: { amount: true } }),
    prisma.codPayout.aggregate({
      where: {
        shopId,
        paidAt: { gte: startOfDhakaMonth() },
      },
      _sum: { amount: true },
    }),
  ]);

  const unpaidCollected = unpaid._sum.collectedAmount ?? 0;
  const unpaidFee = unpaid._sum.courierFee ?? 0;

  return {
    inTransitAmount: inTransit._sum.codAmount ?? 0,
    inTransitCount: inTransit._count._all,
    withCourierAmount: unpaidCollected - unpaidFee,
    withCourierCollected: unpaidCollected,
    withCourierFee: unpaidFee,
    withCourierCount: unpaid._count._all,
    receivedAmount: received._sum.amount ?? 0,
    receivedThisMonth: receivedThisMonth._sum.amount ?? 0,
  };
}

export async function getUnpaidShipments(shopId: string, provider?: CourierProvider) {
  return prisma.shipment.findMany({
    where: {
      shopId,
      status: { in: ["DELIVERED", "PARTIAL_DELIVERED"] },
      payoutId: null,
      ...(provider ? { provider } : {}),
    },
    orderBy: { bookedAt: "asc" },
    include: {
      order: {
        select: { id: true, orderNumber: true, customerName: true, deliveredAt: true },
      },
    },
  });
}

export type UnpaidShipment = Awaited<ReturnType<typeof getUnpaidShipments>>[number];

export async function getPayouts(shopId: string) {
  return prisma.codPayout.findMany({
    where: { shopId },
    orderBy: { paidAt: "desc" },
    take: 30,
    include: { _count: { select: { shipments: true } } },
  });
}
