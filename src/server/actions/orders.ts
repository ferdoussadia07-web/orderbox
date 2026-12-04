"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/phone";
import { canTransition, ORDER_STATUS_META } from "@/lib/constants";
import type { ActionResult } from "@/lib/action-result";
import { OrderSource, OrderStatus } from "@/generated/prisma/enums";
import { lookupCustomerByPhone, type CustomerLookup } from "@/server/queries/customers";
import { changeOrderStatus } from "@/server/services/order-status";
import { ActionError, actionContext, errorMessage, refreshAll } from "./_helpers";

/** অর্ডার ফর্মে ফোন নম্বর টাইপ করলে কাস্টমারের ইতিহাস */
export async function lookupCustomerAction(phoneInput: string): Promise<CustomerLookup | null> {
  const ctx = await actionContext();
  const phone = normalizePhone(phoneInput);
  if (!phone) return null;
  return lookupCustomerByPhone(ctx.shopId, phone);
}

const money = z.coerce.number().int("পূর্ণ সংখ্যা দিন").min(0, "ঋণাত্মক হতে পারবে না");

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "কাস্টমারের নাম দিন"),
  phone: z.string().transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)" });
      return z.NEVER;
    }
    return p;
  }),
  address: z.string().trim().min(5, "পূর্ণ ঠিকানা দিন"),
  source: z.enum(OrderSource).default("FACEBOOK"),
  items: z
    .array(
      z.object({
        productId: z.string().nullish(),
        name: z.string().trim().min(1, "প্রোডাক্টের নাম দিন"),
        unitPrice: money,
        quantity: z.coerce.number().int().min(1, "পরিমাণ কমপক্ষে ১"),
      }),
    )
    .min(1, "কমপক্ষে একটা প্রোডাক্ট দিন"),
  deliveryCharge: money,
  discount: money,
  advancePaid: money,
  note: z.string().trim().max(500).optional(),
});

export type CreateOrderInput = z.input<typeof createOrderSchema>;

export async function createOrderAction(
  input: CreateOrderInput,
): Promise<ActionResult<{ id: string; orderNumber: number }>> {
  try {
    const ctx = await actionContext();
    const data = createOrderSchema.parse(input);

    const subtotal = data.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const codAmount = subtotal + data.deliveryCharge - data.discount - data.advancePaid;
    if (codAmount < 0) throw new ActionError("ডিসকাউন্ট/অগ্রিম মোট টাকার চেয়ে বেশি হয়ে গেছে");

    // প্রোডাক্ট আইডি এই শপের কিনা যাচাই
    const productIds = data.items.map((i) => i.productId).filter((id): id is string => !!id);
    if (productIds.length) {
      const owned = await prisma.product.count({
        where: { shopId: ctx.shopId, id: { in: productIds } },
      });
      if (owned !== new Set(productIds).size) throw new ActionError("প্রোডাক্ট পাওয়া যায়নি");
    }

    const order = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.upsert({
        where: { shopId_phone: { shopId: ctx.shopId, phone: data.phone } },
        create: {
          shopId: ctx.shopId,
          phone: data.phone,
          name: data.customerName,
          address: data.address,
        },
        update: { name: data.customerName, address: data.address },
      });

      const { orderSeq } = await tx.shop.update({
        where: { id: ctx.shopId },
        data: { orderSeq: { increment: 1 } },
        select: { orderSeq: true },
      });

      return tx.order.create({
        data: {
          shopId: ctx.shopId,
          orderNumber: orderSeq,
          customerId: customer.id,
          customerName: data.customerName,
          phone: data.phone,
          address: data.address,
          source: data.source,
          subtotal,
          deliveryCharge: data.deliveryCharge,
          discount: data.discount,
          advancePaid: data.advancePaid,
          codAmount,
          note: data.note || null,
          createdById: ctx.userId,
          items: {
            create: data.items.map((i) => ({
              productId: i.productId || null,
              name: i.name,
              unitPrice: i.unitPrice,
              quantity: i.quantity,
            })),
          },
          events: {
            create: { type: "CREATED", toStatus: "PENDING", userId: ctx.userId, message: "অর্ডার তৈরি" },
          },
        },
        select: { id: true, orderNumber: true },
      });
    });

    refreshAll();
    return { ok: true, data: order };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function updateOrderStatusAction(
  orderId: string,
  to: OrderStatus,
): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const status = z.enum(OrderStatus).parse(to);

    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, shopId: ctx.shopId },
        select: { id: true, status: true },
      });
      if (!order) throw new ActionError("অর্ডার পাওয়া যায়নি");
      if (!canTransition(order.status, status)) {
        throw new ActionError(
          `${ORDER_STATUS_META[order.status].label} থেকে ${ORDER_STATUS_META[status].label} করা যায় না`,
        );
      }
      await changeOrderStatus(tx, {
        orderId: order.id,
        from: order.status,
        to: status,
        userId: ctx.userId,
      });
    });

    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function addOrderNoteAction(orderId: string, message: string): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const text = z.string().trim().min(1, "নোট লিখুন").max(500).parse(message);

    const order = await prisma.order.findFirst({
      where: { id: orderId, shopId: ctx.shopId },
      select: { id: true },
    });
    if (!order) throw new ActionError("অর্ডার পাওয়া যায়নি");

    await prisma.orderEvent.create({
      data: { orderId, type: "NOTE", message: text, userId: ctx.userId },
    });
    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
