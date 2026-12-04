"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { syncAllShipmentsAction } from "@/server/actions/courier";
import { Button } from "@/components/ui/button";

export function SyncAllButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await syncAllShipmentsAction();
          if (!res.ok) return void toast.error(res.error);
          const { checked, updated, failed } = res.data;
          toast.success(
            `${checked}টা পার্সেল চেক হয়েছে, ${updated}টা আপডেট${failed ? `, ${failed}টা ব্যর্থ` : ""}`,
          );
        })
      }
    >
      <RefreshCw className={pending ? "animate-spin" : ""} />
      কুরিয়ার sync
    </Button>
  );
}
