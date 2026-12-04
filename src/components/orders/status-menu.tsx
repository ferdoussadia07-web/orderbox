"use client";

import { useTransition } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUS_META, ORDER_TRANSITIONS } from "@/lib/constants";
import { updateOrderStatusAction } from "@/server/actions/orders";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/shared/status-badge";

/** স্ট্যাটাস ব্যাজে ক্লিক করলে যেসব স্ট্যাটাসে যাওয়া যায় সেগুলো দেখায় */
export function StatusMenu({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [pending, startTransition] = useTransition();
  const options = ORDER_TRANSITIONS[status];

  function change(to: OrderStatus) {
    startTransition(async () => {
      const res = await updateOrderStatusAction(orderId, to);
      if (res.ok) toast.success(`স্ট্যাটাস: ${ORDER_STATUS_META[to].label}`);
      else toast.error(res.error);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-auto gap-1 px-1 py-0.5" disabled={pending}>
          <StatusBadge status={status} />
          {pending ? <Loader2 className="size-3 animate-spin" /> : <ChevronDown className="size-3" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs">স্ট্যাটাস বদলান</DropdownMenuLabel>
        {options.map((to) => (
          <DropdownMenuItem key={to} onSelect={() => change(to)}>
            <StatusBadge status={to} />
            <span className="text-xs text-muted-foreground">{ORDER_STATUS_META[to].bn}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
