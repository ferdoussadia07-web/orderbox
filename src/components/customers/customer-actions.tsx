"use client";

import { useState, useTransition } from "react";
import { Ban, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { toggleBlockCustomerAction, updateCustomerNoteAction } from "@/server/actions/catalog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function BlockButton({ id, isBlocked }: { id: string; isBlocked: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={isBlocked ? "outline" : "destructive"}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleBlockCustomerAction(id);
          if (res.ok) toast.success(isBlocked ? "আনব্লক করা হয়েছে" : "ব্লক করা হয়েছে");
          else toast.error(res.error);
        })
      }
    >
      {isBlocked ? <ShieldCheck /> : <Ban />}
      {isBlocked ? "আনব্লক" : "ব্লক করুন"}
    </Button>
  );
}

export function CustomerNote({ id, note }: { id: string; note: string | null }) {
  const [value, setValue] = useState(note ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-2">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        placeholder="এই কাস্টমার সম্পর্কে নোট (নতুন অর্ডারের সময় দেখাবে)"
      />
      <Button
        variant="secondary"
        size="sm"
        className="justify-self-end"
        disabled={pending || value === (note ?? "")}
        onClick={() =>
          startTransition(async () => {
            const res = await updateCustomerNoteAction(id, value);
            if (res.ok) toast.success("নোট সেভ হয়েছে");
            else toast.error(res.error);
          })
        }
      >
        সেভ
      </Button>
    </div>
  );
}
