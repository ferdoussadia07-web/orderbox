"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatTaka } from "@/lib/format";

type Point = { day: string; orders: number; delivered: number; returned: number; value: number };

const config = {
  orders: { label: "অর্ডার", color: "var(--chart-1)" },
} satisfies ChartConfig;

function dayLabel(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** একটাই সিরিজ (দৈনিক অর্ডার), তাই লেজেন্ড লাগে না; টাইটেলেই নাম আছে। বাকি তথ্য টুলটিপে। */
export function OrdersChart({ data }: { data: Point[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ left: -16, right: 8, top: 8 }} barCategoryGap="25%">
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={16}
          tickFormatter={dayLabel}
        />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={({ active, payload }) => {
            const p = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
            if (!p) return null;
            return (
              <div className="grid min-w-40 gap-1 rounded-lg border bg-background px-3 py-2 text-xs shadow-lg">
                <div className="font-medium">{dayLabel(p.day)}</div>
                <Row label="অর্ডার" value={p.orders} swatch />
                <Row label="মোট মূল্য" value={formatTaka(p.value)} />
                <Row label="ডেলিভারড" value={p.delivered} />
                <Row label="ফেরত" value={p.returned} />
              </div>
            );
          }}
        />
        <Bar dataKey="orders" fill="var(--color-orders)" radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ChartContainer>
  );
}

function Row({ label, value, swatch }: { label: string; value: string | number; swatch?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {swatch && <span className="size-2 rounded-[2px] bg-(--color-orders)" />}
        {label}
      </span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}
