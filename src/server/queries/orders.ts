import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { KANBAN_STATUSES, ORDER_STATUSES } from "@/lib/constants";
import { assessRisk } from "@/lib/risk";
import { trackingUrl } from "@/server/couriers";
import { getHistories } from "./customers";

const PAGE_SIZE = 30;

export function parseStatus(value: string | undefined): OrderStatus | undefined {
  return ORDER_STATUSES.find((s) => s === value?.toUpperCase());
}

function buildWhere(shopId: string, opts: { status?: OrderStatus; q?: string }) {
  const q = opts.q?.trim();
  const digits = q?.replace(/\D/g, "");
  const where: Prisma.OrderWhereInput = { shopId };
  if (opts.status) where.status = opts.status;
  if (q) {
    where.OR = [
      { customerName: { contains: q, mode: "insensitive" } },
      ...(digits ? [{ phone: { contains: digits } }] : []),
      ...(digits && digits.length <= 7 ? [{ orderNumber: Number(digits) }] : []),
      { shipment: { consignmentId: { contains: q } } },
    ];
  }
  return where;
}

export async function listOrders(
  shopId: string,
  opts: { status?: OrderStatus; q?: string; page?: number },
) {
  const page = Math.max(1, opts.page ?? 1);
  const where = buildWhere(shopId, opts);

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        items: { select: { name: true, quantity: true } },
        shipment: { select: { provider: true, status: true, consignmentId: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const histories = await getHistories(shopId, [...new Set(orders.map((o) => o.customerId))]);

  return {
    orders: orders.map((o) => ({
      ...o,
      risk: assessRisk(histories.get(o.customerId)!),
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export type OrderListItem = Awaited<ReturnType<typeof listOrders>>["orders"][number];

/** স্ট্যাটাস ট্যাবের পাশে সংখ্যা দেখানোর জন্য */
export async function getStatusCounts(shopId: string) {
  const rows = await prisma.order.groupBy({
    by: ["status"],
    where: { shopId },
    _count: { _all: true },
  });
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  for (const r of rows) counts[r.status] = r._count._all;
  return counts;
}

/** Kanban: প্রতি কলামে সর্বশেষ ৫০টা */
export async function getKanbanOrders(shopId: string, q?: string) {
  const columns = await Promise.all(
    KANBAN_STATUSES.map((status) =>
      prisma.order.findMany({
        where: buildWhere(shopId, { status, q }),
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          phone: true,
          codAmount: true,
          status: true,
          createdAt: true,
          shipment: { select: { provider: true, status: true } },
        },
      }),
    ),
  );
  return columns.flat();
}

export type KanbanOrder = Awaited<ReturnType<typeof getKanbanOrders>>[number];

export async function getOrderDetail(shopId: string, id: string) {
  const order = await prisma.order.findFirst({
    where: { id, shopId },
    include: {
      items: true,
      shipment: true,
      customer: true,
      createdBy: { select: { name: true } },
      events: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true } } },
      },
    },
  });
  if (!order) return null;

  const history = {
    ...(await getHistories(shopId, [order.customerId])).get(order.customerId)!,
    isBlocked: order.customer.isBlocked,
  };

  return {
    order,
    history,
    risk: assessRisk(history),
    trackingLink: order.shipment
      ? trackingUrl(order.shipment.provider, order.shipment.trackingCode, order.phone)
      : null,
  };
}

export async function getActiveCouriers(shopId: string) {
  return prisma.courierAccount.findMany({
    where: { shopId, isActive: true },
    select: { provider: true },
  });
}
