"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { addOrderNoteAction } from "@/server/actions/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NoteForm({ orderId }: { orderId: string }) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await addOrderNoteAction(orderId, text);
          if (res.ok) setText("");
          else toast.error(res.error);
        });
      }}
    >
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="নোট লিখুন (যেমন: কাস্টমার ফোন ধরেনি)"
      />
      <Button type="submit" variant="secondary" disabled={pending || !text.trim()}>
        যোগ করুন
      </Button>
    </form>
  );
}
