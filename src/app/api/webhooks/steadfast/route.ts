import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { mapSteadfastStatus } from "@/server/couriers/status-map";
import { applyShipmentUpdate } from "@/server/services/shipment-sync";

/**
 * Steadfast webhook
 * Steadfast panel → API → Webhook:
 *   URL: https://<your-domain>/api/webhooks/steadfast
 *   Auth token (Bearer): Settings পেজে দেখানো webhook secret
 *
 * Payload: { consignment_id, invoice, status, cod_amount, updated_at, (notification_type, delivery_charge, tracking_message) }
 */
type SteadfastWebhook = {
  notification_type?: string;
  consignment_id?: number | string;
  status?: string;
  cod_amount?: number | string;
  delivery_charge?: number | string;
  tracking_message?: string;
};

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as SteadfastWebhook | null;
  if (!body?.consignment_id) {
    return NextResponse.json({ status: "error", message: "Invalid payload" }, { status: 400 });
  }

  const shipment = await prisma.shipment.findUnique({
    where: {
      provider_consignmentId: { provider: "STEADFAST", consignmentId: String(body.consignment_id) },
    },
    include: { shop: { select: { courierAccounts: { where: { provider: "STEADFAST" } } } } },
  });
  // অচেনা consignment: 200 দিয়ে দেওয়া হয় যাতে কুরিয়ার বারবার retry না করে
  if (!shipment) return NextResponse.json({ status: "success", message: "Ignored" });

  const account = shipment.shop.courierAccounts[0];
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!account || !safeEqual(token, account.webhookSecret)) {
    return NextResponse.json({ status: "error", message: "Unauthorized" }, { status: 401 });
  }

  // অফিশিয়াল উদাহরণে notification_type থাকে না, তাই status থাকলেই প্রয়োগ করা হয়।
  // অন্য ধরনের নোটিফিকেশন (return/payout) এলে শুধু 200 ফেরত দেওয়া হয়।
  const isStatusUpdate = !body.notification_type || body.notification_type === "delivery_status";
  if (isStatusUpdate && body.status) {
    await applyShipmentUpdate(shipment.id, {
      status: mapSteadfastStatus(body.status),
      courierStatus: body.status,
      collectedAmount: body.cod_amount !== undefined ? Number(body.cod_amount) : undefined,
      courierFee: body.delivery_charge !== undefined ? Number(body.delivery_charge) : undefined,
    });
  } else if (body.tracking_message) {
    await prisma.orderEvent.create({
      data: { orderId: shipment.orderId, type: "COURIER_UPDATE", message: body.tracking_message },
    });
  }

  return NextResponse.json({ status: "success", message: "Webhook received successfully." });
}
