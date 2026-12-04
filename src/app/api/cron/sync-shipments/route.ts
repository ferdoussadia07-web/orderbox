import { NextResponse, type NextRequest } from "next/server";
import { syncPendingShipments } from "@/server/services/shipment-sync";

export const maxDuration = 60;

/**
 * Vercel Cron থেকে চলে (vercel.json দেখুন)। সব শপের চলমান পার্সেলের স্ট্যাটাস আপডেট করে।
 * Vercel নিজে `Authorization: Bearer <CRON_SECRET>` হেডার পাঠায়।
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncPendingShipments({ limit: 100 });
  return NextResponse.json(result);
}
