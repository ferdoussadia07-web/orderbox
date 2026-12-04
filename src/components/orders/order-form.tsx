"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { OrderSource } from "@/generated/prisma/enums";
import type { ProductOption } from "@/server/queries/products";
import type { CustomerLookup } from "@/server/queries/customers";
import { createOrderAction, lookupCustomerAction } from "@/server/actions/orders";
import { DELIVERY_CHARGE_PRESETS, ORDER_SOURCES } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";
import { formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field } from "@/components/shared/field";
import { CustomerInsight } from "./customer-insight";

type Item = { key: number; productId: string | null; name: string; unitPrice: string; quantity: string };

const CUSTOM = "__custom";
let nextKey = 1;
const emptyItem = (): Item => ({ key: nextKey++, productId: null, name: "", unitPrice: "", quantity: "1" });
const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));

export function OrderForm({ products }: { products: ProductOption[] }) {
  const router = useRouter();
  const [submitting, startSubmit] = useTransition();
  const [looking, startLookup] = useTransition();

  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [source, setSource] = useState<OrderSource>("FACEBOOK");
  const [items, setItems] = useState<Item[]>(() => [emptyItem()]);
  const [deliveryCharge, setDeliveryCharge] = useState(String(DELIVERY_CHARGE_PRESETS[0].amount));
  const [discount, setDiscount] = useState("0");
  const [advancePaid, setAdvancePaid] = useState("0");
  const [note, setNote] = useState("");
  const [lookup, setLookup] = useState<CustomerLookup | null>(null);
  const [error, setError] = useState<string | null>(null);

  const normalized = normalizePhone(phone);

  const lookedUp = useRef<string | null>(null);

  // সঠিক নম্বর হলেই কাস্টমারের ইতিহাস খোঁজা
  function onPhoneChange(value: string) {
    setPhone(value);
    const n = normalizePhone(value);
    if (n === lookedUp.current) return;
    lookedUp.current = n;
    if (!n) return setLookup(null);

    startLookup(async () => {
      const res = await lookupCustomerAction(n);
      if (lookedUp.current !== n) return; // এর মধ্যে নম্বর বদলে গেছে
      setLookup(res);
      if (res?.customer) {
        setCustomerName((v) => v || res.customer!.name);
        setAddress((v) => v || res.customer!.address || "");
      }
    });
  }

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + num(i.unitPrice) * Math.max(1, num(i.quantity)), 0),
    [items],
  );
  const cod = subtotal + num(deliveryCharge) - num(discount) - num(advancePaid);

  function updateItem(key: number, patch: Partial<Item>) {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function pickProduct(key: number, value: string) {
    if (value === CUSTOM) return updateItem(key, { productId: null });
    const p = products.find((x) => x.id === value);
    if (p) updateItem(key, { productId: p.id, name: p.name, unitPrice: String(p.price) });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startSubmit(async () => {
      const res = await createOrderAction({
        customerName,
        phone,
        address,
        source,
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          unitPrice: num(i.unitPrice),
          quantity: Math.max(1, num(i.quantity)),
        })),
        deliveryCharge: num(deliveryCharge),
        discount: num(discount),
        advancePaid: num(advancePaid),
        note,
      });
      if (!res.ok) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`অর্ডার #${res.data.orderNumber} তৈরি হয়েছে`);
      router.push(`/orders/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">কাস্টমার</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field
              label="মোবাইল নম্বর"
              htmlFor="phone"
              hint={
                looking ? (
                  <span className="inline-flex items-center gap-1">
                    <Loader2 className="size-3 animate-spin" /> আগের অর্ডার খোঁজা হচ্ছে…
                  </span>
                ) : phone && !normalized ? (
                  "01XXXXXXXXX ফরম্যাটে দিন"
                ) : undefined
              }
            >
              <Input
                id="phone"
                value={phone}
                onChange={(e) => onPhoneChange(e.target.value)}
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                autoFocus
                required
              />
            </Field>
            <Field label="নাম" htmlFor="customerName">
              <Input
                id="customerName"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </Field>
            <Field label="পূর্ণ ঠিকানা" htmlFor="address" className="sm:col-span-2" hint="বাসা/রোড, এলাকা, থানা, জেলা">
              <Textarea
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                required
              />
            </Field>
            <Field label="অর্ডার এসেছে" htmlFor="source">
              <Select value={source} onValueChange={(v) => setSource(v as OrderSource)}>
                <SelectTrigger id="source" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ORDER_SOURCES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">প্রোডাক্ট</CardTitle>
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={() => setItems((l) => [...l, emptyItem()])}>
                <Plus /> আরেকটা
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-3">
            {items.map((item, idx) => (
              <div key={item.key} className="grid items-end gap-2 sm:grid-cols-[1fr_6rem_4.5rem_auto]">
                <div className="grid gap-1.5">
                  {products.length > 0 && (
                    <Select value={item.productId ?? CUSTOM} onValueChange={(v) => pickProduct(item.key, v)}>
                      <SelectTrigger className="w-full" aria-label={`প্রোডাক্ট ${idx + 1}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={CUSTOM}>অন্য প্রোডাক্ট (হাতে লিখুন)</SelectItem>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} · {formatTaka(p.price)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {!item.productId && (
                    <Input
                      placeholder="প্রোডাক্টের নাম / সাইজ / কালার"
                      value={item.name}
                      onChange={(e) => updateItem(item.key, { name: e.target.value })}
                      required
                    />
                  )}
                </div>
                <Input
                  aria-label="দাম"
                  placeholder="দাম"
                  inputMode="numeric"
                  value={item.unitPrice}
                  onChange={(e) => updateItem(item.key, { unitPrice: e.target.value })}
                  required
                />
                <Input
                  aria-label="পরিমাণ"
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateItem(item.key, { quantity: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="মুছুন"
                  disabled={items.length === 1}
                  onClick={() => setItems((l) => l.filter((i) => i.key !== item.key))}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Field label="ডেলিভারি চার্জ" htmlFor="deliveryCharge">
              <Input
                id="deliveryCharge"
                inputMode="numeric"
                value={deliveryCharge}
                onChange={(e) => setDeliveryCharge(e.target.value)}
              />
              <div className="flex gap-1">
                {DELIVERY_CHARGE_PRESETS.map((p) => (
                  <Button
                    key={p.label}
                    type="button"
                    size="xs"
                    variant={num(deliveryCharge) === p.amount ? "secondary" : "ghost"}
                    onClick={() => setDeliveryCharge(String(p.amount))}
                  >
                    {p.label} ৳{p.amount}
                  </Button>
                ))}
              </div>
            </Field>
            <Field label="ডিসকাউন্ট" htmlFor="discount">
              <Input id="discount" inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
            <Field label="অগ্রিম পেমেন্ট" htmlFor="advancePaid" hint="বিকাশ/নগদে আগে নেওয়া টাকা">
              <Input
                id="advancePaid"
                inputMode="numeric"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
              />
            </Field>
            <Field label="নোট (কুরিয়ারেও যাবে)" htmlFor="note" className="sm:col-span-3">
              <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: বিকেলে ডেলিভারি দিবেন" />
            </Field>
          </CardContent>
        </Card>
      </div>

      <div className="grid content-start gap-4 lg:sticky lg:top-20">
        {lookup && <CustomerInsight data={lookup} />}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">হিসাব</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <Row label="প্রোডাক্ট" value={formatTaka(subtotal)} />
            <Row label="ডেলিভারি চার্জ" value={`+ ${formatTaka(num(deliveryCharge))}`} />
            <Row label="ডিসকাউন্ট" value={`− ${formatTaka(num(discount))}`} />
            <Row label="অগ্রিম" value={`− ${formatTaka(num(advancePaid))}`} />
            <div className="mt-1 flex items-center justify-between border-t pt-3">
              <span className="font-medium">COD (কাস্টমার দেবে)</span>
              <span className={`text-xl font-semibold tabular-nums ${cod < 0 ? "text-destructive" : ""}`}>
                {formatTaka(cod)}
              </span>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="mt-2 w-full" disabled={submitting || cod < 0}>
              {submitting && <Loader2 className="animate-spin" />}
              অর্ডার সেভ করুন
            </Button>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
