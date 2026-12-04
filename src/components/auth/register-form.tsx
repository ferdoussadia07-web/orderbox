"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction } from "@/server/actions/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field } from "@/components/shared/field";
import { SubmitButton } from "@/components/shared/submit-button";

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, null);
  const errors = state?.fieldErrors ?? {};
  const v = state?.values;

  return (
    <Card>
      <CardHeader>
        <CardTitle>নতুন অ্যাকাউন্ট</CardTitle>
        <CardDescription>আপনার পেজের অর্ডার ম্যানেজ করা শুরু করুন</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4">
          {state?.error && !state.fieldErrors && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <Field label="আপনার নাম" htmlFor="name" error={errors.name}>
            <Input id="name" name="name" autoComplete="name" defaultValue={v?.name} required />
          </Field>
          <Field label="পেজ / শপের নাম" htmlFor="shopName" error={errors.shopName}>
            <Input
              id="shopName"
              name="shopName"
              placeholder="যেমন: রঙধনু ফ্যাশন"
              defaultValue={v?.shopName}
              required
            />
          </Field>
          <Field label="ইমেইল" htmlFor="email" error={errors.email}>
            <Input id="email" name="email" type="email" autoComplete="email" defaultValue={v?.email} required />
          </Field>
          <Field label="পাসওয়ার্ড" htmlFor="password" error={errors.password} hint="কমপক্ষে ৮ অক্ষর">
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <SubmitButton pending={pending} className="w-full">
            অ্যাকাউন্ট খুলুন
          </SubmitButton>
          <p className="text-center text-sm text-muted-foreground">
            আগেই অ্যাকাউন্ট আছে?{" "}
            <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
              লগইন
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
