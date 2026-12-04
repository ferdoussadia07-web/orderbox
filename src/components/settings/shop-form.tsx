"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { updateShopAction } from "@/server/actions/settings";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { SubmitButton } from "@/components/shared/submit-button";

export function ShopForm({ shop }: { shop: { name: string; phone: string | null; address: string | null } }) {
  const [state, action, pending] = useActionState(updateShopAction, null);

  useEffect(() => {
    if (state?.ok) toast.success(state.message);
    else if (state?.error) toast.error(state.error);
  }, [state]);

  const errors = state?.fieldErrors ?? {};
  const v = state?.values;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="শপ / পেজের নাম" htmlFor="name" error={errors.name}>
        <Input id="name" name="name" defaultValue={v?.name ?? shop.name} required />
      </Field>
      <Field label="ফোন" htmlFor="phone" error={errors.phone}>
        <Input id="phone" name="phone" defaultValue={v?.phone ?? shop.phone ?? ""} />
      </Field>
      <Field label="পিকআপ ঠিকানা" htmlFor="address" error={errors.address} className="sm:col-span-2">
        <Input id="address" name="address" defaultValue={v?.address ?? shop.address ?? ""} />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pending={pending}>সেভ করুন</SubmitButton>
      </div>
    </form>
  );
}
