import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUS_META } from "@/lib/constants";

type Tx = Prisma.TransactionClient;

const TIMESTAMP_FIELD: Partial<Record<OrderStatus, keyof Prisma.OrderUpdateInput>> = {
  CONFIRMED: "confirmedAt",
  SHIPPED: "shippedAt",
  DELIVERED: "deliveredAt",
  RETURNED: "returnedAt",
  CANCELLED: "cancelledAt",
};

/**
 * অর্ডারের স্ট্যাটাস বদলায়, টাইমস্ট্যাম্প সেট করে আর টাইমলাইনে ইভেন্ট লেখে।
 * সব জায়গা (ম্যানুয়াল, কুরিয়ার sync, ওয়েবহুক) এই একটা ফাংশন ব্যবহার করে।
 */
export async function changeOrderStatus(
  tx: Tx,
  params: {
    orderId: string;
    from: OrderStatus;
    to: OrderStatus;
    userId?: string | null;
    message?: string;
    type?: "STATUS_CHANGE" | "COURIER_UPDATE";
  },
) {
  if (params.from === params.to) return;

  const field = TIMESTAMP_FIELD[params.to];
  await tx.order.update({
    where: { id: params.orderId },
    data: { status: params.to, ...(field ? { [field]: new Date() } : {}) },
  });

  await tx.orderEvent.create({
    data: {
      orderId: params.orderId,
      type: params.type ?? "STATUS_CHANGE",
      fromStatus: params.from,
      toStatus: params.to,
      userId: params.userId ?? null,
      message:
        params.message ??
        `${ORDER_STATUS_META[params.from].label} → ${ORDER_STATUS_META[params.to].label}`,
    },
  });
}
