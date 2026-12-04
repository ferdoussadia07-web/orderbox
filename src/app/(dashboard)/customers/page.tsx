import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { requireShop } from "@/server/dal";
import { listCustomers } from "@/server/queries/customers";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { RiskBadge } from "@/components/shared/risk-badge";

export const metadata: Metadata = { title: "কাস্টমার" };

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const { shopId } = await requireShop();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const risk = sp.risk === "risky" ? "risky" : undefined;
  const page = Number(sp.page) || 1;

  const { customers, pageCount, total } = await listCustomers(shopId, { q, risk, page });

  return (
    <>
      <PageHeader title="কাস্টমার" description={`মোট ${total} জন`} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchInput placeholder="নাম বা ফোন নম্বর…" />
        <div className="flex gap-1 text-sm">
          {[
            { key: undefined, label: "সবাই" },
            { key: "risky", label: "ফেরত দিয়েছে / ব্লকড" },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.key ? `/customers?risk=${t.key}` : "/customers"}
              className={cn(
                "rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted",
                risk === t.key && "bg-muted font-medium text-foreground",
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </div>

      {customers.length === 0 ? (
        <EmptyState icon={Users} title="কোনো কাস্টমার পাওয়া যায়নি" description="অর্ডার যোগ করলে কাস্টমার অটোমেটিক তৈরি হয়।" />
      ) : (
        <>
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>কাস্টমার</TableHead>
                  <TableHead className="text-right">অর্ডার</TableHead>
                  <TableHead className="text-right">ডেলিভারড</TableHead>
                  <TableHead className="text-right">ফেরত</TableHead>
                  <TableHead>রিস্ক</TableHead>
                  <TableHead className="hidden md:table-cell">যোগ হয়েছে</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/customers/${c.id}`} className="block hover:underline">
                        <div className="font-medium">{c.name}</div>
                        <div className="font-mono text-xs text-muted-foreground">{c.phone}</div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.history.total}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.history.delivered}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.history.returned}</TableCell>
                    <TableCell>
                      <RiskBadge risk={c.risk} />
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {formatDate(c.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} pageCount={pageCount} basePath="/customers" params={{ q, risk }} />
        </>
      )}
    </>
  );
}
