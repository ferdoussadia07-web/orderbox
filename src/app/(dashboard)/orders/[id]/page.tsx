import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Phone } from "lucide-react";
import { requireShop } from "@/server/dal";
import { getActiveCouriers, getOrderDetail } from "@/server/queries/orders";
import { ORDER_SOURCES } from "@/lib/constants";
import { formatDateTime, formatOrderNumber, formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { CourierPanel } from "@/components/orders/courier-panel";
import { CustomerInsight } from "@/components/orders/customer-insight";
import { NoteForm } from "@/components/orders/note-form";
import { QuickStatusButtons } from "@/components/orders/quick-status-buttons";

export const metadata: Metadata = { title: "অর্ডার" };

export default async function OrderDetailPage({ params }: PageProps<"/orders/[id]">) {
  const { shopId } = await requireShop();
  const { id } = await params;
  const [detail, couriers] = await Promise.all([getOrderDetail(shopId, id), getActiveCouriers(shopId)]);
  if (!detail) notFound();

  const { order, history, risk, trackingLink } = detail;

  return (
    <>
      <PageHeader
        title={`অর্ডার ${formatOrderNumber(order.orderNumber)}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            {[
              formatDateTime(order.createdAt),
              order.createdBy?.name,
              ORDER_SOURCES.find((s) => s.value === order.source)?.label,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        }
        actions={<QuickStatusButtons orderId={order.id} status={order.status} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{order.customerName}</CardTitle>
              <p className="font-mono text-sm text-muted-foreground">{order.phone}</p>
              <CardAction className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={`tel:${order.phone}`}>
                    <Phone /> কল
                  </a>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/customers/${order.customerId}`}>প্রোফাইল</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="text-sm">
              <p className="whitespace-pre-line">{order.address}</p>
              {order.note && <p className="mt-2 text-muted-foreground">নোট: {order.note}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">প্রোডাক্ট</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {order.items.map((i) => (
                <div key={i.id} className="flex justify-between gap-4">
                  <span>
                    {i.name} <span className="text-muted-foreground">× {i.quantity}</span>
                  </span>
                  <span className="tabular-nums">{formatTaka(i.unitPrice * i.quantity)}</span>
                </div>
              ))}
              <div className="mt-2 grid gap-1 border-t pt-3">
                <Line label="সাবটোটাল" value={formatTaka(order.subtotal)} />
                <Line label="ডেলিভারি চার্জ" value={`+ ${formatTaka(order.deliveryCharge)}`} />
                {order.discount > 0 && <Line label="ডিসকাউন্ট" value={`− ${formatTaka(order.discount)}`} />}
                {order.advancePaid > 0 && <Line label="অগ্রিম" value={`− ${formatTaka(order.advancePaid)}`} />}
                <div className="flex justify-between pt-1 text-base font-semibold">
                  <span>COD</span>
                  <span className="tabular-nums">{formatTaka(order.codAmount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">টাইমলাইন</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <NoteForm orderId={order.id} />
              <ol className="relative grid gap-4 border-l pl-5">
                {order.events.map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-background bg-muted-foreground" />
                    <div className="flex flex-wrap items-center gap-2">
                      {e.toStatus && e.type !== "CREATED" ? (
                        <StatusBadge status={e.toStatus} />
                      ) : null}
                      <span>{e.message}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateTime(e.createdAt)}
                      {e.user ? ` · ${e.user.name}` : e.type === "COURIER_UPDATE" ? " · কুরিয়ার" : ""}
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <CourierPanel
            orderId={order.id}
            orderStatus={order.status}
            shipment={
              order.shipment && {
                provider: order.shipment.provider,
                consignmentId: order.shipment.consignmentId,
                trackingCode: order.shipment.trackingCode,
                status: order.shipment.status,
                courierStatus: order.shipment.courierStatus,
                codAmount: order.shipment.codAmount,
                collectedAmount: order.shipment.collectedAmount,
                courierFee: order.shipment.courierFee,
                bookedAt: order.shipment.bookedAt,
                lastSyncedAt: order.shipment.lastSyncedAt,
              }
            }
            providers={couriers.map((c) => c.provider)}
            trackingLink={trackingLink}
          />
          <CustomerInsight
            data={{
              customer: {
                id: order.customer.id,
                name: order.customer.name,
                phone: order.customer.phone,
                address: order.customer.address,
                isBlocked: order.customer.isBlocked,
                note: order.customer.note,
              },
              history,
              risk,
              recentOrders: [],
            }}
          />
        </div>
      </div>
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
