"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { COURIER_META } from "@/lib/constants";
import type { ActionResult } from "@/lib/action-result";
import { CourierProvider } from "@/generated/prisma/enums";
import { getCourierClient } from "@/server/couriers";
import { changeOrderStatus } from "@/server/services/order-status";
import { syncPendingShipments, syncShipment } from "@/server/services/shipment-sync";
import { ActionError, actionContext, errorMessage, refreshAll } from "./_helpers";

const bookSchema = z.object({
  orderId: z.string().min(1),
  provider: z.enum(CourierProvider),
  note: z.string().trim().max(250).optional(),
  weightKg: z.coerce.number().min(0.1).max(30).optional(),
});

/** এক ক্লিকে কুরিয়ারে পার্সেল বুক */
export async function bookParcelAction(
  input: z.input<typeof bookSchema>,
): Promise<ActionResult<{ consignmentId: string }>> {
  try {
    const ctx = await actionContext();
    const data = bookSchema.parse(input);

    const order = await prisma.order.findFirst({
      where: { id: data.orderId, shopId: ctx.shopId },
      include: { items: true, shipment: true },
    });
    if (!order) throw new ActionError("অর্ডার পাওয়া যায়নি");
    if (order.status !== "CONFIRMED") {
      throw new ActionError("শুধু Confirmed অর্ডার কুরিয়ারে বুক করা যায়");
    }
    if (order.shipment && order.shipment.status !== "CANCELLED") {
      throw new ActionError("এই অর্ডার আগেই কুরিয়ারে বুক করা হয়েছে");
    }

    const account = await prisma.courierAccount.findUnique({
      where: { shopId_provider: { shopId: ctx.shopId, provider: data.provider } },
    });
    if (!account?.isActive) {
      throw new ActionError(`${COURIER_META[data.provider].label} সেটআপ করা নেই (Settings দেখুন)`);
    }

    // বাতিল পার্সেল আবার বুক করলে invoice আলাদা হতে হয়
    const invoice = order.shipment
      ? `${order.orderNumber}-R${Date.now().toString(36)}`
      : String(order.orderNumber);

    const client = getCourierClient(account);
    const result = await client.createParcel({
      invoice,
      recipientName: order.customerName,
      recipientPhone: order.phone,
      recipientAddress: order.address,
      codAmount: order.codAmount,
      itemDescription: order.items.map((i) => `${i.name} x${i.quantity}`).join(", ").slice(0, 200),
      itemQuantity: order.items.reduce((s, i) => s + i.quantity, 0),
      note: data.note ?? order.note ?? undefined,
      weightKg: data.weightKg,
    });

    await prisma.$transaction(async (tx) => {
      if (order.shipment) await tx.shipment.delete({ where: { id: order.shipment.id } });

      await tx.shipment.create({
        data: {
          shopId: ctx.shopId,
          orderId: order.id,
          provider: data.provider,
          consignmentId: result.consignmentId,
          trackingCode: result.trackingCode,
          courierStatus: result.courierStatus,
          codAmount: order.codAmount,
          courierFee: result.courierFee ?? 0,
          status: "BOOKED",
          rawResponse: result.raw as object,
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: "COURIER_BOOKED",
          userId: ctx.userId,
          message: `${COURIER_META[data.provider].label}-এ বুক হয়েছে (ID: ${result.consignmentId})`,
        },
      });

      await changeOrderStatus(tx, {
        orderId: order.id,
        from: order.status,
        to: "SHIPPED",
        userId: ctx.userId,
      });
    });

    refreshAll();
    return { ok: true, data: { consignmentId: result.consignmentId } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function syncOrderShipmentAction(orderId: string): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const shipment = await prisma.shipment.findFirst({
      where: { orderId, shopId: ctx.shopId },
      select: { id: true },
    });
    if (!shipment) throw new ActionError("এই অর্ডারের কোনো পার্সেল নেই");

    await syncShipment(shipment.id);
    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function syncAllShipmentsAction(): Promise<
  ActionResult<{ checked: number; updated: number; failed: number }>
> {
  try {
    const ctx = await actionContext();
    const result = await syncPendingShipments({ shopId: ctx.shopId, limit: 40 });
    refreshAll();
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
