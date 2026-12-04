"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUS_META, ORDER_TRANSITIONS } from "@/lib/constants";
import { updateOrderStatusAction } from "@/server/actions/orders";
import { Button } from "@/components/ui/button";

/** অর্ডার পেজে বড় বাটন: Confirm / Cancel / Delivered ইত্যাদি */
export function QuickStatusButtons({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [pending, startTransition] = useTransition();
  const options = ORDER_TRANSITIONS[status];
  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((to) => (
        <Button
          key={to}
          variant={to === "CANCELLED" || to === "RETURNED" ? "outline" : to === "PENDING" || (status === "SHIPPED" && to === "CONFIRMED") ? "ghost" : "default"}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await updateOrderStatusAction(orderId, to);
              if (res.ok) toast.success(`স্ট্যাটাস: ${ORDER_STATUS_META[to].label}`);
              else toast.error(res.error);
            })
          }
        >
          {ORDER_STATUS_META[to].label} করুন
        </Button>
      ))}
    </div>
  );
}
