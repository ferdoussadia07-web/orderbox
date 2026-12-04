import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { CustomerLookup } from "@/server/queries/customers";
import { formatDate, formatOrderNumber, formatTaka } from "@/lib/format";
import { RiskBadge } from "@/components/shared/risk-badge";
import { StatusBadge } from "@/components/shared/status-badge";

/** কাস্টমারের আগের অর্ডার ও ফেরতের ইতিহাস: ফেক অর্ডার ধরার জন্য */
export function CustomerInsight({ data }: { data: CustomerLookup }) {
  const { history, risk, recentOrders, customer } = data;
  const danger = risk.level === "HIGH" || risk.level === "BLOCKED";

  return (
    <div className={`grid gap-3 rounded-xl border p-4 ${danger ? "border-rose-300 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">কাস্টমার রিপোর্ট</span>
        <RiskBadge risk={risk} />
      </div>
      {danger && (
        <p className="flex gap-2 text-sm text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {risk.description}
        </p>
      )}
      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          ["মোট", history.total],
          ["ডেলিভারড", history.delivered],
          ["ফেরত", history.returned],
          ["বাতিল", history.cancelled],
        ].map(([label, n]) => (
          <div key={label} className="rounded-lg bg-muted/60 py-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      {!danger && <p className="text-xs text-muted-foreground">{risk.description}</p>}
      {customer?.note && (
        <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          নোট: {customer.note}
        </p>
      )}
      {recentOrders.length > 0 && (
        <ul className="grid gap-1.5 text-sm">
          {recentOrders.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-2">
              <Link href={`/orders/${o.id}`} className="font-mono text-xs hover:underline" target="_blank">
                {formatOrderNumber(o.orderNumber)}
              </Link>
              <span className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</span>
              <span className="tabular-nums">{formatTaka(o.codAmount)}</span>
              <StatusBadge status={o.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
