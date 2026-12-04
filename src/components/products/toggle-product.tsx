"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { toggleProductAction } from "@/server/actions/catalog";
import { Button } from "@/components/ui/button";

export function ToggleProduct({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleProductAction(id);
          if (!res.ok) toast.error(res.error);
        })
      }
    >
      {isActive ? "বন্ধ করুন" : "চালু করুন"}
    </Button>
  );
}
