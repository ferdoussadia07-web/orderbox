import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { mapPathaoStatus } from "@/server/couriers/status-map";
import { applyShipmentUpdate } from "@/server/services/shipment-sync";

/**
 * Pathao webhook
 * Pathao merchant panel → Developer's API → Webhook Integration:
 *   URL: https://<your-domain>/api/webhooks/pathao
 *   Secret: Settings পেজে দেখানো webhook secret (প্রতিটা কলে X-PATHAO-Signature হেডারে আসে)
 *
 * URL যাচাইয়ের সময় Pathao { "event": "webhook_integration" } পাঠায় এবং
 * রেসপন্সে HTTP 202 আর X-Pathao-Merchant-Webhook-Integration-Secret হেডার চায়।
 * হেডারের মান: রিকোয়েস্টে এলে সেটাই ফেরত, না এলে PATHAO_WEBHOOK_INTEGRATION_SECRET env।
 */
type PathaoWebhook = {
  consignment_id?: string | number;
  merchant_order_id?: string;
  event?: string;
  order_status?: string;
  collected_amount?: number;
  delivery_fee?: number;
};

const INTEGRATION_HEADER = "X-Pathao-Merchant-Webhook-Integration-Secret";

function ack(req: NextRequest, message = "Webhook received successfully") {
  const res = NextResponse.json({ status: 202, message }, { status: 202 });
  const value = req.headers.get(INTEGRATION_HEADER) ?? process.env.PATHAO_WEBHOOK_INTEGRATION_SECRET;
  if (value) res.headers.set(INTEGRATION_HEADER, value);
  return res;
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as PathaoWebhook | null;

  // ইন্টিগ্রেশন যাচাই (ডাটা বদলায় না, তাই সিগনেচার ছাড়াই ack)
  if (!body || body.event === "webhook_integration" || !body.consignment_id) {
    return ack(req, "Webhook integration successful");
  }

  const shipment = await prisma.shipment.findUnique({
    where: {
      provider_consignmentId: { provider: "PATHAO", consignmentId: String(body.consignment_id) },
    },
    include: { shop: { select: { courierAccounts: { where: { provider: "PATHAO" } } } } },
  });
  // অচেনা consignment: ack দেওয়া হয় যাতে Pathao বারবার retry না করে
  if (!shipment) return ack(req, "Ignored");

  const account = shipment.shop.courierAccounts[0];
  const signature = req.headers.get("x-pathao-signature") ?? "";
  if (!account || !safeEqual(signature, account.webhookSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = body.event ?? body.order_status;
  if (raw) {
    await applyShipmentUpdate(shipment.id, {
      status: mapPathaoStatus(raw),
      courierStatus: raw,
      collectedAmount: body.collected_amount,
      courierFee: body.delivery_fee,
    });
  }

  return ack(req);
}
