import "server-only";
import { prisma } from "@/lib/prisma";
import { daysAgoDhaka, dhakaDayKey, startOfDhakaDay } from "@/lib/dates";
import { ORDER_STATUSES } from "@/lib/constants";
import type { OrderStatus } from "@/generated/prisma/enums";
import { getCodSummary } from "./cod";

const CHART_DAYS = 14;

type DailyRow = { day: string; orders: number; delivered: number; returned: number; value: number };

export async function getDashboardData(shopId: string) {
  const todayStart = startOfDhakaDay();
  const monthStart = daysAgoDhaka(29);
  const chartStart = daysAgoDhaka(CHART_DAYS - 1);

  const [today, statusRows, deliveredValue, pendingCount, daily, recent, cod] = await Promise.all([
    prisma.order.aggregate({
      where: { shopId, createdAt: { gte: todayStart }, status: { not: "CANCELLED" } },
      _count: { _all: true },
      _sum: { codAmount: true, advancePaid: true },
    }),
    prisma.order.groupBy({
      by: ["status"],
      where: { shopId, createdAt: { gte: monthStart } },
      _count: { _all: true },
    }),
    prisma.order.aggregate({
      where: { shopId, status: "DELIVERED", deliveredAt: { gte: monthStart } },
      _sum: { codAmount: true, advancePaid: true },
      _count: { _all: true },
    }),
    prisma.order.count({ where: { shopId, status: "PENDING" } }),
    // ঢাকা সময় অনুযায়ী দিনভিত্তিক গ্রুপিং
    prisma.$queryRaw<DailyRow[]>`
      SELECT
        to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS day,
        count(*)::int AS orders,
        count(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered,
        count(*) FILTER (WHERE status = 'RETURNED')::int AS returned,
        coalesce(sum("codAmount" + "advancePaid") FILTER (WHERE status <> 'CANCELLED'), 0)::int AS value
      FROM "Order"
      WHERE "shopId" = ${shopId} AND "createdAt" >= ${chartStart}
      GROUP BY 1
      ORDER BY 1`,
    prisma.order.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        codAmount: true,
        status: true,
        createdAt: true,
      },
    }),
    getCodSummary(shopId),
  ]);

  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
    OrderStatus,
    number
  >;
  for (const r of statusRows) byStatus[r.status] = r._count._all;

  const finished = byStatus.DELIVERED + byStatus.RETURNED;
  const deliveryRate = finished > 0 ? byStatus.DELIVERED / finished : null;
  const returnRate = finished > 0 ? byStatus.RETURNED / finished : null;

  // যেসব দিনে অর্ডার নেই সেগুলো ০ দিয়ে পূরণ
  const dailyMap = new Map(daily.map((d) => [d.day, d]));
  const series = Array.from({ length: CHART_DAYS }, (_, i) => {
    const key = dhakaDayKey(new Date(chartStart.getTime() + i * 86_400_000));
    const row = dailyMap.get(key);
    return {
      day: key,
      orders: row?.orders ?? 0,
      delivered: row?.delivered ?? 0,
      returned: row?.returned ?? 0,
      value: row?.value ?? 0,
    };
  });

  return {
    todayOrders: today._count._all,
    todayValue: (today._sum.codAmount ?? 0) + (today._sum.advancePaid ?? 0),
    pendingCount,
    monthOrders: Object.values(byStatus).reduce((a, b) => a + b, 0),
    deliveredCount: deliveredValue._count._all,
    revenue: (deliveredValue._sum.codAmount ?? 0) + (deliveredValue._sum.advancePaid ?? 0),
    deliveryRate,
    returnRate,
    byStatus,
    series,
    recent,
    cod,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
