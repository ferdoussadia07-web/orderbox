import type { Metadata } from "next";
import Link from "next/link";
import { Columns3, List, ShoppingBag } from "lucide-react";
import { requireShop } from "@/server/dal";
import { getKanbanOrders, getStatusCounts, listOrders, parseStatus } from "@/server/queries/orders";
import { ORDER_STATUSES, ORDER_STATUS_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { OrdersTable } from "@/components/orders/orders-table";
import { KanbanBoard } from "@/components/orders/kanban-board";
import { SyncAllButton } from "@/components/orders/sync-all-button";

export const metadata: Metadata = { title: "অর্ডার" };

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  const { shopId } = await requireShop();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const view = one(sp.view) === "kanban" ? "kanban" : "table";
  const q = one(sp.q);
  const status = parseStatus(one(sp.status));
  const page = Number(one(sp.page)) || 1;

  const linkFor = (params: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { view: view === "kanban" ? "kanban" : undefined, q, status: status?.toLowerCase(), ...params };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const qs = next.toString();
    return qs ? `/orders?${qs}` : "/orders";
  };

  return (
    <>
      <PageHeader
        title="অর্ডার"
        description="সব অর্ডার, স্ট্যাটাস আর কুরিয়ার এক জায়গায়"
        actions={
          <>
            <SyncAllButton />
            <Button asChild>
              <Link href="/orders/new">+ নতুন অর্ডার</Link>
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchInput placeholder="নাম, ফোন, অর্ডার নং, consignment…" />
        <div className="flex rounded-lg border p-0.5">
          <Button variant={view === "table" ? "secondary" : "ghost"} size="sm" asChild>
            <Link href={linkFor({ view: undefined })}>
              <List /> টেবিল
            </Link>
          </Button>
          <Button variant={view === "kanban" ? "secondary" : "ghost"} size="sm" asChild>
            <Link href={linkFor({ view: "kanban", status: undefined })}>
              <Columns3 /> Kanban
            </Link>
          </Button>
        </div>
      </div>

      {view === "kanban" ? (
        <KanbanBoard orders={await getKanbanOrders(shopId, q)} />
      ) : (
        <TableView shopId={shopId} q={q} status={status} page={page} linkFor={linkFor} />
      )}
    </>
  );
}

async function TableView({
  shopId,
  q,
  status,
  page,
  linkFor,
}: {
  shopId: string;
  q?: string;
  status?: (typeof ORDER_STATUSES)[number];
  page: number;
  linkFor: (p: Record<string, string | undefined>) => string;
}) {
  const [{ orders, pageCount }, counts] = await Promise.all([
    listOrders(shopId, { status, q, page }),
    getStatusCounts(shopId),
  ]);
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  const tabs = [
    { key: undefined, label: "সব", count: all },
    ...ORDER_STATUSES.map((s) => ({ key: s, label: ORDER_STATUS_META[s].label, count: counts[s] })),
  ];

  return (
    <>
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={linkFor({ status: t.key?.toLowerCase(), page: undefined })}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground",
              status === t.key && "border-primary font-medium text-foreground",
            )}
          >
            {t.label}
            <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums">{t.count}</span>
          </Link>
        ))}
      </nav>

      {orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={q || status ? "কিছু পাওয়া যায়নি" : "এখনো কোনো অর্ডার নেই"}
          description={q || status ? "অন্য কিছু দিয়ে খুঁজে দেখুন।" : "প্রথম অর্ডারটা যোগ করে শুরু করুন।"}
          action={
            !q && !status ? (
              <Button asChild>
                <Link href="/orders/new">+ নতুন অর্ডার</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <OrdersTable orders={orders} />
          <Pagination
            page={page}
            pageCount={pageCount}
            basePath="/orders"
            params={{ q, status: status?.toLowerCase() }}
          />
        </>
      )}
    </>
  );
}
