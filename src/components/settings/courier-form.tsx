"use client";

import { useActionState, useEffect, useSyncExternalStore, useTransition } from "react";
import { CheckCircle2, Copy, PlugZap } from "lucide-react";
import { toast } from "sonner";
import type { CourierProvider } from "@/generated/prisma/enums";
import type { CourierSetting } from "@/server/queries/settings";
import { saveCourierAction, testCourierAction } from "@/server/actions/settings";
import { COURIER_META } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/shared/field";
import { SubmitButton } from "@/components/shared/submit-button";

const FIELDS: Record<CourierProvider, { name: string; label: string; secret: boolean }[]> = {
  STEADFAST: [
    { name: "apiKey", label: "API Key", secret: true },
    { name: "secretKey", label: "Secret Key", secret: true },
  ],
  PATHAO: [
    { name: "clientId", label: "Client ID", secret: true },
    { name: "clientSecret", label: "Client Secret", secret: true },
    { name: "username", label: "লগইন ইমেইল", secret: false },
    { name: "password", label: "পাসওয়ার্ড", secret: true },
    { name: "storeId", label: "Store ID", secret: false },
  ],
};

const HELP: Record<CourierProvider, string> = {
  STEADFAST: "Steadfast merchant panel → API সেকশন থেকে API Key ও Secret Key নিন।",
  PATHAO: "Pathao merchant panel → Developer's API থেকে Client ID/Secret নিন। Store ID স্টোর লিস্টে পাবেন।",
};

const WEBHOOK_PATH: Record<CourierProvider, string> = {
  STEADFAST: "/api/webhooks/steadfast",
  PATHAO: "/api/webhooks/pathao",
};

export function CourierForm({ setting }: { setting: CourierSetting }) {
  const { provider } = setting;
  const [state, action, pending] = useActionState(saveCourierAction, null);
  const [testing, startTest] = useTransition();
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  useEffect(() => {
    if (state?.ok) toast.success(state.message);
    else if (state?.error) toast.error(state.error);
  }, [state]);

  const errors = state?.fieldErrors ?? {};
  const v = state?.values;
  const preview = setting.configured ? setting.preview : {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {COURIER_META[provider].label}
          {setting.configured &&
            (setting.isActive ? (
              <Badge variant="secondary">
                <CheckCircle2 /> চালু
              </Badge>
            ) : (
              <Badge variant="outline">বন্ধ</Badge>
            ))}
        </CardTitle>
        <CardDescription>{HELP[provider]}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form action={action} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="provider" value={provider} />
          {FIELDS[provider].map((f) => (
            <Field
              key={f.name}
              label={f.label}
              htmlFor={`${provider}-${f.name}`}
              error={errors[f.name]}
              hint={setting.configured && f.secret ? `সেভ করা আছে: ${preview[f.name] ?? ""} (খালি রাখলে বদলাবে না)` : undefined}
            >
              <Input
                id={`${provider}-${f.name}`}
                name={f.name}
                type={f.secret && f.name === "password" ? "password" : "text"}
                defaultValue={v?.[f.name] ?? (!f.secret ? preview[f.name] ?? "" : "")}
                autoComplete="off"
              />
            </Field>
          ))}
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={v ? v.isActive === "on" : setting.configured ? setting.isActive : true}
                className="size-4 accent-primary"
              />
              চালু রাখুন
            </label>
            {provider === "PATHAO" && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="isSandbox"
                  defaultChecked={v ? v.isSandbox === "on" : setting.configured ? setting.isSandbox : false}
                  className="size-4 accent-primary"
                />
                Sandbox (টেস্ট মোড)
              </label>
            )}
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <SubmitButton pending={pending}>সেভ করুন</SubmitButton>
            {setting.configured && (
              <Button
                type="button"
                variant="outline"
                disabled={testing}
                onClick={() =>
                  startTest(async () => {
                    const res = await testCourierAction(provider);
                    if (res.ok) toast.success(res.data);
                    else toast.error(res.error);
                  })
                }
              >
                <PlugZap /> কানেকশন টেস্ট
              </Button>
            )}
          </div>
        </form>

        {setting.configured && (
          <div className="grid gap-2 rounded-lg bg-muted/60 p-3 text-sm">
            <p className="font-medium">অটো স্ট্যাটাস আপডেট (Webhook)</p>
            <p className="text-xs text-muted-foreground">
              কুরিয়ারের প্যানেলে নিচের URL আর{" "}
              {provider === "STEADFAST" ? "Bearer token" : "webhook secret"} বসান। তাহলে ডেলিভারি/ফেরত হলেই
              এখানে অর্ডার আপডেট হয়ে যাবে।
            </p>
            <CopyRow label="URL" value={`${origin}${WEBHOOK_PATH[provider]}`} />
            <CopyRow label="Secret" value={setting.webhookSecret} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 text-xs text-muted-foreground">{label}</span>
      <code className="flex-1 truncate rounded bg-background px-2 py-1 text-xs">{value}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="কপি"
        onClick={() => {
          void navigator.clipboard.writeText(value);
          toast.success("কপি হয়েছে");
        }}
      >
        <Copy />
      </Button>
    </div>
  );
}
