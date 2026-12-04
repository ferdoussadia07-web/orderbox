"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import type { CourierProvider } from "@/generated/prisma/enums";
import { recordPayoutAction, updateShipmentAmountsAction } from "@/server/actions/cod";
import { COURIER_META, SHIPMENT_STATUS_LABEL } from "@/lib/constants";
import { formatDate, formatOrderNumber, formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Field } from "@/components/shared/field";

export type UnpaidRow = {
  id: string;
  provider: CourierProvider;
  consignmentId: string;
  status: "DELIVERED" | "PARTIAL_DELIVERED" | string;
  collectedAmount: number;
  courierFee: number;
  orderId: string;
  orderNumber: number;
  customerName: string;
  deliveredAt: Date | null;
};

/**
 * ডেলিভারড কিন্তু এখনো টাকা না পাওয়া পার্সেল।
 * কুরিয়ার পেমেন্ট পাঠালে পার্সেলগুলো বাছাই করে "পেমেন্ট পেয়েছি" চাপুন।
 */
export function UnpaidShipments({ rows }: { rows: UnpaidRow[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<UnpaidRow | null>(null);
  const [confirming, setConfirming] = useState(false);

  const providers = useMemo(() => [...new Set(rows.map((r) => r.provider))], [rows]);
  const chosen = rows.filter((r) => selected.has(r.id));
  const chosenProviders = new Set(chosen.map((r) => r.provider));
  const total = chosen.reduce((s, r) => s + r.collectedAmount - r.courierFee, 0);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectProvider(p: CourierProvider) {
    setSelected(new Set(rows.filter((r) => r.provider === p).map((r) => r.id)));
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {providers.map((p) => (
          <Button key={p} variant="outline" size="sm" onClick={() => selectProvider(p)}>
            সব {COURIER_META[p].label} বাছাই
          </Button>
        ))}
        {selected.size > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            বাছাই বাদ
          </Button>
        )}
        <div className="flex-1" />
        <Button
          disabled={selected.size === 0 || chosenProviders.size !== 1}
          onClick={() => setConfirming(true)}
        >
          পেমেন্ট পেয়েছি ({selected.size}) · {formatTaka(total)}
        </Button>
      </div>
      {chosenProviders.size > 1 && (
        <p className="text-xs text-destructive">একবারে একটা কুরিয়ারের পার্সেল বাছাই করুন।</p>
      )}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>অর্ডার</TableHead>
              <TableHead>কুরিয়ার</TableHead>
              <TableHead className="hidden sm:table-cell">ডেলিভারি</TableHead>
              <TableHead className="text-right">তোলা</TableHead>
              <TableHead className="text-right">চার্জ</TableHead>
              <TableHead className="text-right">পাবেন</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} data-state={selected.has(r.id) ? "selected" : undefined}>
                <TableCell>
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={selected.has(r.id)}
                    onChange={() => toggle(r.id)}
                    aria-label={`${formatOrderNumber(r.orderNumber)} বাছাই`}
                  />
                </TableCell>
                <TableCell>
                  <Link href={`/orders/${r.orderId}`} className="hover:underline">
                    <span className="font-mono">{formatOrderNumber(r.orderNumber)}</span>{" "}
                    <span className="text-muted-foreground">{r.customerName}</span>
                  </Link>
                </TableCell>
                <TableCell className="text-xs">
                  {COURIER_META[r.provider].label}
                  {r.status === "PARTIAL_DELIVERED" && (
                    <span className="block text-amber-600">{SHIPMENT_STATUS_LABEL.PARTIAL_DELIVERED}</span>
                  )}
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                  {r.deliveredAt ? formatDate(r.deliveredAt) : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatTaka(r.collectedAmount)}</TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {formatTaka(r.courierFee)}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatTaka(r.collectedAmount - r.courierFee)}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon-xs" aria-label="অংক ঠিক করুন" onClick={() => setEditing(r)}>
                    <Pencil />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {editing && <EditAmounts row={editing} onClose={() => setEditing(null)} />}
      {confirming && chosenProviders.size === 1 && (
        <ConfirmPayout
          provider={[...chosenProviders][0]}
          ids={[...selected]}
          total={total}
          onClose={(done) => {
            setConfirming(false);
            if (done) setSelected(new Set());
          }}
        />
      )}
    </div>
  );
}

function ConfirmPayout({
  provider,
  ids,
  total,
  onClose,
}: {
  provider: CourierProvider;
  ids: string[];
  total: number;
  onClose: (done: boolean) => void;
}) {
  const [reference, setReference] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>পেমেন্ট রেকর্ড করুন</DialogTitle>
          <DialogDescription>
            {COURIER_META[provider].label} থেকে {ids.length}টা পার্সেলের জন্য {formatTaka(total)} পেয়েছেন।
          </DialogDescription>
        </DialogHeader>
        <Field label="রেফারেন্স (ঐচ্ছিক)" htmlFor="ref" hint="ব্যাংক/বিকাশ ট্রানজেকশন বা কুরিয়ারের ইনভয়েস নম্বর">
          <Input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await recordPayoutAction({ provider, shipmentIds: ids, reference });
                if (!res.ok) return void toast.error(res.error);
                toast.success(`${formatTaka(res.data.amount)} রেকর্ড হয়েছে`);
                onClose(true);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            নিশ্চিত করুন
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditAmounts({ row, onClose }: { row: UnpaidRow; onClose: () => void }) {
  const [collected, setCollected] = useState(String(row.collectedAmount));
  const [fee, setFee] = useState(String(row.courierFee));
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>অংক ঠিক করুন · {formatOrderNumber(row.orderNumber)}</DialogTitle>
          <DialogDescription>কুরিয়ারের ইনভয়েস দেখে তোলা টাকা আর চার্জ মিলিয়ে নিন।</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <Field label="তোলা টাকা" htmlFor="collected">
            <Input id="collected" inputMode="numeric" value={collected} onChange={(e) => setCollected(e.target.value)} />
          </Field>
          <Field label="কুরিয়ার চার্জ" htmlFor="fee">
            <Input id="fee" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await updateShipmentAmountsAction({
                  shipmentId: row.id,
                  collectedAmount: Number(collected) || 0,
                  courierFee: Number(fee) || 0,
                });
                if (!res.ok) return void toast.error(res.error);
                toast.success("আপডেট হয়েছে");
                onClose();
              })
            }
          >
            সেভ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
