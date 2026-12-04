import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Phone } from "lucide-react";
import { requireShop } from "@/server/dal";
import { getCustomerDetail } from "@/server/queries/customers";
import { COURIER_META } from "@/lib/constants";
import { formatDateTime, formatOrderNumber, formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { RiskBadge } from "@/components/shared/risk-badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { BlockButton, CustomerNote } from "@/components/customers/customer-actions";

export const metadata: Metadata = { title: "কাস্টমার" };

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { shopId } = await requireShop();
  const { id } = await params;
  const detail = await getCustomerDetail(shopId, id);
  if (!detail) notFound();
  const { customer, history, risk, deliveredValue } = detail;

  return (
    <>
      <PageHeader
        title={customer.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{customer.phone}</span>
            <RiskBadge risk={risk} />
          </span>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <a href={`tel:${customer.phone}`}>
                <Phone /> কল
              </a>
            </Button>
            <BlockButton id={customer.id} isBlocked={customer.isBlocked} />
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">অর্ডার ইতিহাস</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>অর্ডার</TableHead>
                  <TableHead>তারিখ</TableHead>
                  <TableHead>কুরিয়ার</TableHead>
                  <TableHead className="text-right">COD</TableHead>
                  <TableHead>স্ট্যাটাস</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customer.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link href={`/orders/${o.id}`} className="font-mono hover:underline">
                        {formatOrderNumber(o.orderNumber)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</TableCell>
                    <TableCell className="text-xs">
                      {o.shipment ? COURIER_META[o.shipment.provider].label : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatTaka(o.codAmount)}</TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">সারাংশ</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <Stat label="মোট অর্ডার" value={history.total} />
              <Stat label="ডেলিভারড" value={history.delivered} />
              <Stat label="ফেরত" value={history.returned} />
              <Stat label="বাতিল" value={history.cancelled} />
              <Stat label="মোট কেনাকাটা" value={formatTaka(deliveredValue)} />
              <p className="mt-2 text-xs text-muted-foreground">{risk.description}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">ঠিকানা ও নোট</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p className="whitespace-pre-line">{customer.address ?? "—"}</p>
              <CustomerNote id={customer.id} note={customer.note} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}
