import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, PackageX, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { requireShop } from "@/server/dal";
import { getDashboardData } from "@/server/queries/dashboard";
import { formatDateTime, formatOrderNumber, formatPercent, formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatCard } from "@/components/dashboard/stat-card";
import { OrdersChart } from "@/components/dashboard/orders-chart";
import { StatusBreakdown } from "@/components/dashboard/status-breakdown";

export const metadata: Metadata = { title: "ড্যাশবোর্ড" };

export default async function DashboardPage() {
  const { shopId, shopName } = await requireShop();
  const d = await getDashboardData(shopId);

  return (
    <>
      <PageHeader
        title={shopName}
        description="আজকের অবস্থা আর গত ৩০ দিনের হিসাব"
        actions={
          <Button asChild>
            <Link href="/orders/new">+ নতুন অর্ডার</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="আজকের অর্ডার"
          icon={ShoppingBag}
          value={d.todayOrders}
          sub={`মোট ${formatTaka(d.todayValue)}`}
        />
        <StatCard
          label="কনফার্ম বাকি"
          icon={Clock}
          value={d.pendingCount}
          sub={
            <Link href="/orders?status=pending" className="underline underline-offset-2">
              Pending অর্ডার দেখুন
            </Link>
          }
        />
        <StatCard
          label="ডেলিভারি রেট"
          icon={CheckCircle2}
          value={formatPercent(d.deliveryRate)}
          sub="ডেলিভারড ÷ (ডেলিভারড + ফেরত), ৩০ দিন"
        />
        <StatCard
          label="রিটার্ন রেট"
          icon={PackageX}
          value={formatPercent(d.returnRate)}
          sub={`${d.byStatus.RETURNED}টা ফেরত, ৩০ দিন`}
        />
        <StatCard
          label="আয় (ডেলিভারড)"
          icon={TrendingUp}
          value={formatTaka(d.revenue)}
          sub={`${d.deliveredCount}টা অর্ডার, ৩০ দিন`}
        />
        <StatCard
          label="কুরিয়ারের কাছে"
          icon={Wallet}
          value={formatTaka(d.cod.withCourierAmount)}
          sub={
            <Link href="/cod" className="underline underline-offset-2">
              পথে আরও {formatTaka(d.cod.inTransitAmount)}
            </Link>
          }
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>দৈনিক অর্ডার</CardTitle>
            <CardDescription>গত ১৪ দিন (বারের উপর হোভার করলে বিস্তারিত)</CardDescription>
          </CardHeader>
          <CardContent>
            <OrdersChart data={d.series} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>স্ট্যাটাস</CardTitle>
            <CardDescription>গত ৩০ দিনের {d.monthOrders}টা অর্ডার</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusBreakdown byStatus={d.byStatus} />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>সাম্প্রতিক অর্ডার</CardTitle>
          <CardAction>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/orders">সব দেখুন →</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {d.recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">এখনো কোনো অর্ডার নেই।</p>
          ) : (
            <ul className="divide-y">
              {d.recent.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/orders/${o.id}`}
                    className="flex items-center gap-3 py-2.5 text-sm hover:bg-muted/50"
                  >
                    <span className="w-14 font-mono text-muted-foreground">
                      {formatOrderNumber(o.orderNumber)}
                    </span>
                    <span className="flex-1 truncate font-medium">{o.customerName}</span>
                    <span className="hidden text-muted-foreground sm:inline">
                      {formatDateTime(o.createdAt)}
                    </span>
                    <span className="w-20 text-right tabular-nums">{formatTaka(o.codAmount)}</span>
                    <StatusBadge status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
