"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, RefreshCw, Truck } from "lucide-react";
import { toast } from "sonner";
import type { CourierProvider, OrderStatus, ShipmentStatus } from "@/generated/prisma/enums";
import { bookParcelAction, syncOrderShipmentAction } from "@/server/actions/courier";
import { COURIER_META, SHIPMENT_STATUS_LABEL } from "@/lib/constants";
import { formatDateTime, formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ShipmentInfo = {
  provider: CourierProvider;
  consignmentId: string;
  trackingCode: string | null;
  status: ShipmentStatus;
  courierStatus: string | null;
  codAmount: number;
  collectedAmount: number;
  courierFee: number;
  bookedAt: Date;
  lastSyncedAt: Date | null;
};

export function CourierPanel({
  orderId,
  orderStatus,
  shipment,
  providers,
  trackingLink,
}: {
  orderId: string;
  orderStatus: OrderStatus;
  shipment: ShipmentInfo | null;
  providers: CourierProvider[];
  trackingLink: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [weight, setWeight] = useState("0.5");
  const canBook = orderStatus === "CONFIRMED" && (!shipment || shipment.status === "CANCELLED");

  function book(provider: CourierProvider) {
    startTransition(async () => {
      const res = await bookParcelAction({ orderId, provider, weightKg: Number(weight) || 0.5 });
      if (res.ok) toast.success(`${COURIER_META[provider].label}-এ বুক হয়েছে (ID ${res.data.consignmentId})`);
      else toast.error(res.error);
    });
  }

  function sync() {
    startTransition(async () => {
      const res = await syncOrderShipmentAction(orderId);
      if (res.ok) toast.success("স্ট্যাটাস আপডেট হয়েছে");
      else toast.error(res.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck className="size-4" /> কুরিয়ার
        </CardTitle>
        {shipment && (
          <CardAction>
            <Button variant="ghost" size="sm" onClick={sync} disabled={pending}>
              <RefreshCw className={pending ? "animate-spin" : ""} /> Sync
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {shipment && (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
            <dt className="text-muted-foreground">কুরিয়ার</dt>
            <dd className="font-medium">{COURIER_META[shipment.provider].label}</dd>
            <dt className="text-muted-foreground">Consignment</dt>
            <dd className="font-mono">{shipment.consignmentId}</dd>
            <dt className="text-muted-foreground">স্ট্যাটাস</dt>
            <dd>
              {SHIPMENT_STATUS_LABEL[shipment.status]}
              {shipment.courierStatus && (
                <span className="block text-xs text-muted-foreground">{shipment.courierStatus}</span>
              )}
            </dd>
            <dt className="text-muted-foreground">COD / তোলা হয়েছে</dt>
            <dd className="tabular-nums">
              {formatTaka(shipment.codAmount)} / {formatTaka(shipment.collectedAmount)}
            </dd>
            <dt className="text-muted-foreground">কুরিয়ার চার্জ</dt>
            <dd className="tabular-nums">{formatTaka(shipment.courierFee)}</dd>
            <dt className="text-muted-foreground">শেষ আপডেট</dt>
            <dd className="text-xs">
              {formatDateTime(shipment.lastSyncedAt ?? shipment.bookedAt)}
            </dd>
          </dl>
        )}
        {trackingLink && (
          <Button variant="outline" size="sm" asChild>
            <Link href={trackingLink} target="_blank" rel="noreferrer">
              <ExternalLink /> ট্র্যাকিং পেজ
            </Link>
          </Button>
        )}

        {canBook && providers.length > 0 && (
          <div className="grid gap-2 rounded-lg border border-dashed p-3">
            {shipment && <p className="text-xs text-muted-foreground">আগের পার্সেল বাতিল হয়েছে, আবার বুক করুন।</p>}
            <div className="flex items-center gap-2">
              <Label htmlFor="weight" className="text-xs whitespace-nowrap">
                ওজন (কেজি)
              </Label>
              <Input
                id="weight"
                className="h-7 w-20"
                inputMode="decimal"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {providers.map((p) => (
                <Button key={p} onClick={() => book(p)} disabled={pending} className="flex-1">
                  {pending ? <Loader2 className="animate-spin" /> : <Truck />}
                  {COURIER_META[p].label}-এ বুক
                </Button>
              ))}
            </div>
          </div>
        )}
        {canBook && providers.length === 0 && (
          <p className="text-muted-foreground">
            কোনো কুরিয়ার সেটআপ করা নেই।{" "}
            <Link href="/settings" className="underline">
              সেটিংসে যোগ করুন
            </Link>
          </p>
        )}
        {!shipment && orderStatus === "PENDING" && (
          <p className="text-muted-foreground">কাস্টমারকে ফোন করে অর্ডার Confirm করলে কুরিয়ারে বুক করা যাবে।</p>
        )}
      </CardContent>
    </Card>
  );
}
