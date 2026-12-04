import "server-only";
import { prisma } from "@/lib/prisma";
import type { ShipmentStatus } from "@/generated/prisma/enums";
import { getCourierClient } from "@/server/couriers";
import {
  FINAL_SHIPMENT_STATUSES,
  orderStatusFromShipment,
} from "@/server/couriers/status-map";
import { SHIPMENT_STATUS_LABEL } from "@/lib/constants";
import { changeOrderStatus } from "./order-status";

export type ShipmentUpdate = {
  status: ShipmentStatus;
  courierStatus: string;
  collectedAmount?: number;
  courierFee?: number;
  raw?: unknown;
};

/**
 * কুরিয়ার থেকে পাওয়া আপডেট (sync বা webhook) শিপমেন্ট ও অর্ডারে প্রয়োগ করে।
 */
export async function applyShipmentUpdate(shipmentId: string, update: ShipmentUpdate) {
  return prisma.$transaction(async (tx) => {
    const shipment = await tx.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      include: { order: { select: { id: true, status: true } } },
    });

    const statusChanged = shipment.status !== update.status;

    // কত টাকা তোলা হয়েছে: কুরিয়ার না জানালে পূর্ণ ডেলিভারিতে পুরো COD ধরা হয়।
    // আংশিক ডেলিভারির অংক কুরিয়ার না দিলে COD পেজ থেকে হাতে ঠিক করা যায়।
    let collectedAmount = shipment.collectedAmount;
    if (update.collectedAmount !== undefined) collectedAmount = update.collectedAmount;
    else if (update.status === "DELIVERED" && collectedAmount === 0) {
      collectedAmount = shipment.codAmount;
    }
    if (update.status === "RETURNED") collectedAmount = 0;

    await tx.shipment.update({
      where: { id: shipmentId },
      data: {
        status: update.status,
        courierStatus: update.courierStatus,
        collectedAmount,
        ...(update.courierFee !== undefined ? { courierFee: update.courierFee } : {}),
        lastSyncedAt: new Date(),
      },
    });

    const targetOrderStatus = orderStatusFromShipment(update.status);
    if (statusChanged && targetOrderStatus && targetOrderStatus !== shipment.order.status) {
      await changeOrderStatus(tx, {
        orderId: shipment.order.id,
        from: shipment.order.status,
        to: targetOrderStatus,
        type: "COURIER_UPDATE",
        message: `কুরিয়ার: ${SHIPMENT_STATUS_LABEL[update.status]} (${update.courierStatus})`,
      });
    } else if (statusChanged) {
      await tx.orderEvent.create({
        data: {
          orderId: shipment.order.id,
          type: "COURIER_UPDATE",
          message: `কুরিয়ার: ${SHIPMENT_STATUS_LABEL[update.status]} (${update.courierStatus})`,
        },
      });
    }

    return { statusChanged };
  });
}

/** একটা শিপমেন্টের স্ট্যাটাস কুরিয়ার API থেকে টেনে আনে */
export async function syncShipment(shipmentId: string) {
  const shipment = await prisma.shipment.findUniqueOrThrow({ where: { id: shipmentId } });
  const account = await prisma.courierAccount.findUnique({
    where: { shopId_provider: { shopId: shipment.shopId, provider: shipment.provider } },
  });
  if (!account) throw new Error(`${shipment.provider} অ্যাকাউন্ট সেটআপ করা নেই`);

  const client = getCourierClient(account);
  const result = await client.getStatus(shipment.consignmentId);
  return applyShipmentUpdate(shipmentId, result);
}

/**
 * চলমান (শেষ না হওয়া) শিপমেন্টগুলো sync করে। Cron বা "সব sync করুন" বাটন থেকে চলে।
 * @param shopId না দিলে সব শপের
 */
export async function syncPendingShipments(opts: { shopId?: string; limit?: number } = {}) {
  const staleBefore = new Date(Date.now() - 20 * 60 * 1000);
  const shipments = await prisma.shipment.findMany({
    where: {
      ...(opts.shopId ? { shopId: opts.shopId } : {}),
      status: { notIn: FINAL_SHIPMENT_STATUSES },
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: staleBefore } }],
    },
    orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
    take: opts.limit ?? 50,
    select: { id: true },
  });

  let updated = 0;
  let failed = 0;
  for (const s of shipments) {
    try {
      const r = await syncShipment(s.id);
      if (r.statusChanged) updated++;
    } catch (err) {
      failed++;
      console.error(`[shipment-sync] ${s.id} ব্যর্থ`, err);
    }
  }

  return { checked: shipments.length, updated, failed };
}
