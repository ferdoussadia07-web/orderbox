import type { OrderStatus, ShipmentStatus } from "@/generated/prisma/enums";

/**
 * Steadfast delivery_status:
 * in_review, pending, hold, delivered, partial_delivered, cancelled, unknown,
 * এবং *_approval_pending ভ্যারিয়েন্ট।
 * Steadfast-এ "cancelled" মানে পার্সেল মার্চেন্টের কাছে ফেরত।
 */
export function mapSteadfastStatus(raw: string): ShipmentStatus {
  const s = raw.toLowerCase();
  if (s.startsWith("partial_delivered")) return "PARTIAL_DELIVERED";
  if (s.startsWith("delivered")) return "DELIVERED";
  if (s.startsWith("cancelled")) return "RETURNED";
  if (s === "hold") return "HOLD";
  if (s === "in_review" || s === "pending") return "IN_TRANSIT";
  return "UNKNOWN";
}

/**
 * Pathao order_status ("Pickup_Requested", "Delivered", "Return" ...) এবং
 * ওয়েবহুক event ("order.delivered", "order.returned" ...) দুটোই বোঝে।
 */
export function mapPathaoStatus(raw: string): ShipmentStatus {
  const s = raw.toLowerCase().replace(/^order\./, "").replace(/_/g, "-");
  if (s.includes("partial")) return "PARTIAL_DELIVERED";
  if (s.includes("delivery-failed")) return "IN_TRANSIT";
  if (s.includes("return")) return "RETURNED";
  if (s.includes("deliver")) return "DELIVERED";
  if (s.includes("pickup-cancel") || s === "cancelled") return "CANCELLED";
  if (s.includes("hold")) return "HOLD";
  if (s.includes("paid") || s.includes("payment-invoice")) return "DELIVERED";
  return "IN_TRANSIT";
}

/** কুরিয়ার স্ট্যাটাস থেকে অর্ডারের স্ট্যাটাস কী হওয়া উচিত (null = বদলানোর দরকার নেই) */
export function orderStatusFromShipment(status: ShipmentStatus): OrderStatus | null {
  switch (status) {
    case "DELIVERED":
    case "PARTIAL_DELIVERED":
      return "DELIVERED";
    case "RETURNED":
      return "RETURNED";
    case "CANCELLED":
      return "CONFIRMED"; // পিকআপের আগেই বাতিল: আবার বুক করা যাবে
    case "BOOKED":
    case "IN_TRANSIT":
    case "HOLD":
      return "SHIPPED";
    default:
      return null;
  }
}

export const FINAL_SHIPMENT_STATUSES: ShipmentStatus[] = [
  "DELIVERED",
  "PARTIAL_DELIVERED",
  "RETURNED",
  "CANCELLED",
];
