"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus } from "@/generated/prisma/enums";
import type { KanbanOrder } from "@/server/queries/orders";
import { updateOrderStatusAction } from "@/server/actions/orders";
import {
  canTransition,
  COURIER_META,
  KANBAN_STATUSES,
  ORDER_STATUS_META,
} from "@/lib/constants";
import { formatOrderNumber, formatTaka } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * ড্র্যাগ-অ্যান্ড-ড্রপ Kanban (কোনো লাইব্রেরি ছাড়া, HTML5 DnD)।
 * ড্রপ করার সাথে সাথে কার্ড সরে যায় (optimistic), সার্ভার রিজেক্ট করলে ফিরে আসে।
 */
export function KanbanBoard({ orders }: { orders: KanbanOrder[] }) {
  const [optimistic, moveOptimistic] = useOptimistic(
    orders,
    (state, { id, to }: { id: string; to: OrderStatus }) =>
      state.map((o) => (o.id === id ? { ...o, status: to } : o)),
  );
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<KanbanOrder | null>(null);
  const [over, setOver] = useState<OrderStatus | null>(null);

  function drop(to: OrderStatus) {
    const order = dragging;
    setDragging(null);
    setOver(null);
    if (!order || order.status === to) return;
    if (!canTransition(order.status, to)) {
      toast.error(
        `${ORDER_STATUS_META[order.status].label} থেকে সরাসরি ${ORDER_STATUS_META[to].label} করা যায় না`,
      );
      return;
    }
    startTransition(async () => {
      moveOptimistic({ id: order.id, to });
      const res = await updateOrderStatusAction(order.id, to);
      if (!res.ok) toast.error(res.error);
    });
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {KANBAN_STATUSES.map((status) => {
        const items = optimistic.filter((o) => o.status === status);
        const total = items.reduce((s, o) => s + o.codAmount, 0);
        const allowed = dragging ? canTransition(dragging.status, status) : false;

        return (
          <section
            key={status}
            onDragOver={(e) => {
              if (!allowed) return;
              e.preventDefault();
              setOver(status);
            }}
            onDragLeave={() => setOver((s) => (s === status ? null : s))}
            onDrop={(e) => {
              e.preventDefault();
              drop(status);
            }}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-xl border bg-muted/40 transition-colors",
              dragging && !allowed && dragging.status !== status && "opacity-50",
              over === status && "border-primary bg-primary/5",
            )}
          >
            <header className="flex items-center justify-between border-b px-3 py-2">
              <div className="flex items-center gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", ORDER_STATUS_META[status].className)}>
                  {ORDER_STATUS_META[status].label}
                </span>
                <span className="text-sm text-muted-foreground">{items.length}</span>
              </div>
              <span className="text-xs tabular-nums text-muted-foreground">{formatTaka(total)}</span>
            </header>
            <div className="flex max-h-[calc(100svh-16rem)] min-h-32 flex-col gap-2 overflow-y-auto p-2">
              {items.map((o) => (
                <article
                  key={o.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    setDragging(o);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                  className={cn(
                    "cursor-grab rounded-lg border bg-card p-3 text-sm shadow-xs active:cursor-grabbing",
                    dragging?.id === o.id && "opacity-40",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <Link href={`/orders/${o.id}`} className="font-mono text-xs text-muted-foreground hover:underline">
                      {formatOrderNumber(o.orderNumber)}
                    </Link>
                    <span className="font-medium tabular-nums">{formatTaka(o.codAmount)}</span>
                  </div>
                  <Link href={`/orders/${o.id}`} className="mt-1 block font-medium hover:underline">
                    {o.customerName}
                  </Link>
                  <div className="font-mono text-xs text-muted-foreground">{o.phone}</div>
                  {o.shipment && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                      <Truck className="size-3" />
                      {COURIER_META[o.shipment.provider].label}
                    </div>
                  )}
                </article>
              ))}
              {items.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">এখানে কোনো অর্ডার নেই</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
