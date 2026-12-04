import "server-only";
import { prisma } from "@/lib/prisma";
import { assessRisk, type CustomerHistory } from "@/lib/risk";
import type { Prisma } from "@/generated/prisma/client";

const PAGE_SIZE = 25;

/** কাস্টমার আইডি → অর্ডার হিস্ট্রি (মোট/ডেলিভারড/ফেরত/বাতিল) */
export async function getHistories(
  shopId: string,
  customerIds: string[],
): Promise<Map<string, CustomerHistory>> {
  const map = new Map<string, CustomerHistory>();
  if (customerIds.length === 0) return map;

  const rows = await prisma.order.groupBy({
    by: ["customerId", "status"],
    where: { shopId, customerId: { in: customerIds } },
    _count: { _all: true },
  });

  for (const id of customerIds) map.set(id, { total: 0, delivered: 0, returned: 0, cancelled: 0 });
  for (const r of rows) {
    const h = map.get(r.customerId)!;
    const n = r._count._all;
    h.total += n;
    if (r.status === "DELIVERED") h.delivered += n;
    if (r.status === "RETURNED") h.returned += n;
    if (r.status === "CANCELLED") h.cancelled += n;
  }
  return map;
}

/** অর্ডার ফর্মে ফোন নম্বর দিলে: আগের অর্ডার + রিস্ক */
export async function lookupCustomerByPhone(shopId: string, phone: string) {
  const customer = await prisma.customer.findUnique({
    where: { shopId_phone: { shopId, phone } },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          codAmount: true,
          createdAt: true,
        },
      },
    },
  });

  if (!customer) {
    const history = { total: 0, delivered: 0, returned: 0, cancelled: 0 };
    return { customer: null, history, risk: assessRisk(history), recentOrders: [] };
  }

  const history = {
    ...(await getHistories(shopId, [customer.id])).get(customer.id)!,
    isBlocked: customer.isBlocked,
  };

  return {
    customer: {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      isBlocked: customer.isBlocked,
      note: customer.note,
    },
    history,
    risk: assessRisk(history),
    recentOrders: customer.orders,
  };
}

export type CustomerLookup = Awaited<ReturnType<typeof lookupCustomerByPhone>>;

export async function listCustomers(
  shopId: string,
  opts: { q?: string; risk?: "risky"; page?: number },
) {
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();

  const filters: Prisma.CustomerWhereInput[] = [];
  if (q) {
    filters.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q.replace(/\D/g, "") || q } },
      ],
    });
  }
  if (opts.risk === "risky") {
    filters.push({ OR: [{ isBlocked: true }, { orders: { some: { status: "RETURNED" } } }] });
  }
  const where: Prisma.CustomerWhereInput = { shopId, AND: filters };

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.customer.count({ where }),
  ]);

  const histories = await getHistories(
    shopId,
    customers.map((c) => c.id),
  );

  return {
    customers: customers.map((c) => {
      const history = { ...histories.get(c.id)!, isBlocked: c.isBlocked };
      return { ...c, history, risk: assessRisk(history) };
    }),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getCustomerDetail(shopId: string, id: string) {
  const customer = await prisma.customer.findFirst({
    where: { id, shopId },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        include: { shipment: { select: { provider: true, status: true } } },
      },
    },
  });
  if (!customer) return null;

  const history = {
    ...(await getHistories(shopId, [customer.id])).get(customer.id)!,
    isBlocked: customer.isBlocked,
  };
  const deliveredValue = customer.orders
    .filter((o) => o.status === "DELIVERED")
    .reduce((sum, o) => sum + o.codAmount + o.advancePaid, 0);

  return { customer, history, risk: assessRisk(history), deliveredValue };
}
