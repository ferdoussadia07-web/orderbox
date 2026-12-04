"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { saveProductAction } from "@/server/actions/catalog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { SubmitButton } from "@/components/shared/submit-button";

type Product = { id: string; name: string; sku: string | null; price: number };

export function ProductDialog({ product, trigger }: { product?: Product; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{product ? "প্রোডাক্ট এডিট" : "নতুন প্রোডাক্ট"}</DialogTitle>
        </DialogHeader>
        {/* প্রতিবার খোলার সময় নতুন করে mount হয়, তাই ফর্ম রিসেট থাকে */}
        {open && <ProductForm product={product} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ProductForm({ product, onDone }: { product?: Product; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveProductAction, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message);
      onDone();
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state, onDone]);

  const errors = state?.fieldErrors ?? {};
  const v = state?.values;
  return (
    <form action={action} className="grid gap-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <Field label="নাম" htmlFor="name" error={errors.name}>
        <Input id="name" name="name" defaultValue={v?.name ?? product?.name} required />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="দাম (৳)" htmlFor="price" error={errors.price}>
          <Input id="price" name="price" inputMode="numeric" defaultValue={v?.price ?? product?.price} required />
        </Field>
        <Field label="SKU (ঐচ্ছিক)" htmlFor="sku" error={errors.sku}>
          <Input id="sku" name="sku" defaultValue={v?.sku ?? product?.sku ?? ""} />
        </Field>
      </div>
      <DialogFooter>
        <SubmitButton pending={pending}>সেভ করুন</SubmitButton>
      </DialogFooter>
    </form>
  );
}

