import Link from "next/link";
import type { OrderListItem } from "@/server/queries/orders";
import { COURIER_META, SHIPMENT_STATUS_LABEL } from "@/lib/constants";
import { formatDateTime, formatOrderNumber, formatTaka } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RiskBadge } from "@/components/shared/risk-badge";
import { StatusMenu } from "./status-menu";

export function OrdersTable({ orders }: { orders: OrderListItem[] }) {
  return (
    <div className="rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">অর্ডার</TableHead>
            <TableHead>কাস্টমার</TableHead>
            <TableHead className="hidden lg:table-cell">প্রোডাক্ট</TableHead>
            <TableHead className="text-right">COD</TableHead>
            <TableHead className="hidden md:table-cell">রিস্ক</TableHead>
            <TableHead className="hidden md:table-cell">কুরিয়ার</TableHead>
            <TableHead>স্ট্যাটাস</TableHead>
            <TableHead className="hidden xl:table-cell">তারিখ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((o) => (
            <TableRow key={o.id}>
              <TableCell>
                <Link href={`/orders/${o.id}`} className="font-mono font-medium hover:underline">
                  {formatOrderNumber(o.orderNumber)}
                </Link>
              </TableCell>
              <TableCell>
                <Link href={`/orders/${o.id}`} className="block hover:underline">
                  <div className="font-medium">{o.customerName}</div>
                  <div className="font-mono text-xs text-muted-foreground">{o.phone}</div>
                </Link>
              </TableCell>
              <TableCell className="hidden max-w-56 truncate text-muted-foreground lg:table-cell">
                {o.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatTaka(o.codAmount)}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <RiskBadge risk={o.risk} />
              </TableCell>
              <TableCell className="hidden text-xs md:table-cell">
                {o.shipment ? (
                  <>
                    <div className="font-medium">{COURIER_META[o.shipment.provider].label}</div>
                    <div className="text-muted-foreground">
                      {SHIPMENT_STATUS_LABEL[o.shipment.status]}
                    </div>
                  </>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>
                <StatusMenu orderId={o.id} status={o.status} />
              </TableCell>
              <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                {formatDateTime(o.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
