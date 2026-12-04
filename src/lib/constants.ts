import type {
  CourierProvider,
  OrderSource,
  OrderStatus,
  ShipmentStatus,
} from "@/generated/prisma/enums";

export const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "RETURNED",
  "CANCELLED",
];

/** Kanban বোর্ডের কলাম (Cancelled আলাদা রাখা হয়েছে, বোর্ডে দেখানো হয় না) */
export const KANBAN_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
  "RETURNED",
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bn: string; className: string }
> = {
  PENDING: {
    label: "Pending",
    bn: "অপেক্ষমাণ",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  CONFIRMED: {
    label: "Confirmed",
    bn: "কনফার্মড",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  },
  SHIPPED: {
    label: "Shipped",
    bn: "পাঠানো হয়েছে",
    className: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  },
  DELIVERED: {
    label: "Delivered",
    bn: "ডেলিভারড",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  RETURNED: {
    label: "Returned",
    bn: "ফেরত",
    className: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  },
  CANCELLED: {
    label: "Cancelled",
    bn: "বাতিল",
    className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-300",
  },
};

/** কোন স্ট্যাটাস থেকে কোথায় যাওয়া যায় */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PENDING", "SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURNED", "CONFIRMED"],
  DELIVERED: ["RETURNED"],
  RETURNED: ["SHIPPED"],
  CANCELLED: ["PENDING"],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export const ORDER_SOURCES: { value: OrderSource; label: string }[] = [
  { value: "FACEBOOK", label: "Facebook" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "WEBSITE", label: "Website" },
  { value: "PHONE", label: "ফোন কল" },
  { value: "OTHER", label: "অন্যান্য" },
];

export const COURIER_META: Record<CourierProvider, { label: string }> = {
  STEADFAST: { label: "Steadfast" },
  PATHAO: { label: "Pathao" },
};

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  BOOKED: "বুক হয়েছে",
  IN_TRANSIT: "পথে আছে",
  DELIVERED: "ডেলিভারড",
  PARTIAL_DELIVERED: "আংশিক ডেলিভারি",
  RETURNED: "ফেরত",
  CANCELLED: "বাতিল",
  HOLD: "হোল্ডে",
  UNKNOWN: "অজানা",
};

/** ঢাকার ভেতরে/বাইরে ডিফল্ট ডেলিভারি চার্জ */
export const DELIVERY_CHARGE_PRESETS = [
  { label: "ঢাকার ভেতরে", amount: 60 },
  { label: "ঢাকার বাইরে", amount: 120 },
];
