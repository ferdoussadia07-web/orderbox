"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/lib/action-result";
import { CourierProvider } from "@/generated/prisma/enums";
import { ActionError, actionContext, errorMessage, refreshAll } from "./_helpers";

const payoutSchema = z.object({
  provider: z.enum(CourierProvider),
  shipmentIds: z.array(z.string()).min(1, "কমপক্ষে একটা পার্সেল বাছাই করুন"),
  reference: z.string().trim().max(100).optional(),
  note: z.string().trim().max(300).optional(),
});

/**
 * কুরিয়ার টাকা পাঠালে: বাছাই করা পার্সেলগুলো "পেমেন্ট পেয়েছি" হিসেবে মার্ক করে
 * একটা CodPayout রেকর্ড তৈরি হয়।
 */
export async function recordPayoutAction(
  input: z.input<typeof payoutSchema>,
): Promise<ActionResult<{ amount: number }>> {
  try {
    const ctx = await actionContext({ manage: true });
    const data = payoutSchema.parse(input);

    const amount = await prisma.$transaction(async (tx) => {
      const shipments = await tx.shipment.findMany({
        where: {
          id: { in: data.shipmentIds },
          shopId: ctx.shopId,
          provider: data.provider,
          payoutId: null,
          status: { in: ["DELIVERED", "PARTIAL_DELIVERED"] },
        },
        select: { id: true, collectedAmount: true, courierFee: true },
      });
      if (shipments.length !== data.shipmentIds.length) {
        throw new ActionError("কিছু পার্সেল আগেই পেমেন্ট হয়ে গেছে বা পাওয়া যায়নি, পেজ রিফ্রেশ করুন");
      }

      const total = shipments.reduce((s, x) => s + x.collectedAmount - x.courierFee, 0);
      const payout = await tx.codPayout.create({
        data: {
          shopId: ctx.shopId,
          provider: data.provider,
          amount: total,
          reference: data.reference || null,
          note: data.note || null,
        },
      });
      await tx.shipment.updateMany({
        where: { id: { in: data.shipmentIds } },
        data: { payoutId: payout.id },
      });
      return total;
    });

    refreshAll();
    return { ok: true, data: { amount } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

const amountsSchema = z.object({
  shipmentId: z.string(),
  collectedAmount: z.coerce.number().int().min(0),
  courierFee: z.coerce.number().int().min(0),
});

/** কুরিয়ারের ইনভয়েস দেখে তোলা টাকা আর চার্জ হাতে ঠিক করা */
export async function updateShipmentAmountsAction(
  input: z.input<typeof amountsSchema>,
): Promise<ActionResult> {
  try {
    const ctx = await actionContext({ manage: true });
    const data = amountsSchema.parse(input);

    const res = await prisma.shipment.updateMany({
      where: { id: data.shipmentId, shopId: ctx.shopId, payoutId: null },
      data: { collectedAmount: data.collectedAmount, courierFee: data.courierFee },
    });
    if (res.count === 0) throw new ActionError("পার্সেল পাওয়া যায়নি বা আগেই পেমেন্ট হয়ে গেছে");

    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
