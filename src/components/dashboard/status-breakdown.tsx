import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUSES, ORDER_STATUS_META } from "@/lib/constants";

/** স্ট্যাটাসভিত্তিক সংখ্যা: একই রঙের অনুভূমিক বার (পরিমাণ বোঝাতে), নাম ও সংখ্যা লেখায় */
export function StatusBreakdown({ byStatus }: { byStatus: Record<OrderStatus, number> }) {
  const max = Math.max(1, ...Object.values(byStatus));
  return (
    <ul className="grid gap-3">
      {ORDER_STATUSES.map((s) => (
        <li key={s} className="grid gap-1">
          <div className="flex justify-between text-sm">
            <span>
              {ORDER_STATUS_META[s].label}{" "}
              <span className="text-muted-foreground">({ORDER_STATUS_META[s].bn})</span>
            </span>
            <span className="font-medium tabular-nums">{byStatus[s]}</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-chart-1"
              style={{ width: `${(byStatus[s] / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
