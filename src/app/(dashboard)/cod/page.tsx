import type { Metadata } from "next";
import { CheckCircle2, Hourglass, Truck, Wallet } from "lucide-react";
import { requireShop } from "@/server/dal";
import { getCodSummary, getPayouts, getUnpaidShipments } from "@/server/queries/cod";
import { COURIER_META } from "@/lib/constants";
import { formatDateTime, formatTaka } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/dashboard/stat-card";
import { UnpaidShipments } from "@/components/cod/unpaid-shipments";

export const metadata: Metadata = { title: "COD হিসাব" };

export default async function CodPage() {
  const { shopId } = await requireShop();
  const [summary, unpaid, payouts] = await Promise.all([
    getCodSummary(shopId),
    getUnpaidShipments(shopId),
    getPayouts(shopId),
  ]);

  return (
    <>
      <PageHeader title="COD হিসাব" description="কুরিয়ারের কাছে কত টাকা আটকে আছে আর কত হাতে পেয়েছেন" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="পথে আছে"
          icon={Truck}
          value={formatTaka(summary.inTransitAmount)}
          sub={`${summary.inTransitCount}টা পার্সেল এখনো ডেলিভারি হয়নি`}
        />
        <StatCard
          label="কুরিয়ারের কাছে আটকে"
          icon={Hourglass}
          value={formatTaka(summary.withCourierAmount)}
          sub={`${summary.withCourierCount}টা ডেলিভারড · তোলা ${formatTaka(summary.withCourierCollected)} − চার্জ ${formatTaka(summary.withCourierFee)}`}
        />
        <StatCard
          label="এই মাসে পেয়েছেন"
          icon={Wallet}
          value={formatTaka(summary.receivedThisMonth)}
        />
        <StatCard label="মোট পেয়েছেন" icon={CheckCircle2} value={formatTaka(summary.receivedAmount)} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>পেমেন্ট বাকি আছে</CardTitle>
          <CardDescription>
            ডেলিভারড হয়েছে কিন্তু কুরিয়ার এখনো টাকা দেয়নি। পেমেন্ট পেলে পার্সেল বাছাই করে রেকর্ড করুন।
          </CardDescription>
        </CardHeader>
        <CardContent>
          {unpaid.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="সব টাকা বুঝে পেয়েছেন" />
          ) : (
            <UnpaidShipments
              rows={unpaid.map((s) => ({
                id: s.id,
                provider: s.provider,
                consignmentId: s.consignmentId,
                status: s.status,
                collectedAmount: s.collectedAmount,
                courierFee: s.courierFee,
                orderId: s.order.id,
                orderNumber: s.order.orderNumber,
                customerName: s.order.customerName,
                deliveredAt: s.order.deliveredAt,
              }))}
            />
          )}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>পেমেন্ট হিস্ট্রি</CardTitle>
        </CardHeader>
        <CardContent>
          {payouts.length === 0 ? (
            <p className="text-sm text-muted-foreground">এখনো কোনো পেমেন্ট রেকর্ড নেই।</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>তারিখ</TableHead>
                  <TableHead>কুরিয়ার</TableHead>
                  <TableHead>রেফারেন্স</TableHead>
                  <TableHead className="text-right">পার্সেল</TableHead>
                  <TableHead className="text-right">টাকা</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs">{formatDateTime(p.paidAt)}</TableCell>
                    <TableCell>{COURIER_META[p.provider].label}</TableCell>
                    <TableCell className="font-mono text-xs">{p.reference ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{p._count.shipments}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatTaka(p.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
