"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <p className="text-lg font-semibold">কিছু একটা ভুল হয়েছে</p>
      <p className="max-w-md text-sm text-muted-foreground">{error.message}</p>
      <Button onClick={() => retry()}>আবার চেষ্টা করুন</Button>
    </div>
  );
}
