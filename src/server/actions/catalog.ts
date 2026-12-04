"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { ActionResult, FormState } from "@/lib/action-result";
import { Prisma } from "@/generated/prisma/client";
import {
  ActionError,
  actionContext,
  errorMessage,
  formToObject,
  keepValues,
  refreshAll,
} from "./_helpers";

// ─────────────── Products ───────────────

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "প্রোডাক্টের নাম দিন"),
  sku: z
    .string()
    .trim()
    .max(50)
    .transform((v) => v || null),
  price: z.coerce.number().int("পূর্ণ সংখ্যা দিন").min(0),
});

export async function saveProductAction(_: FormState, formData: FormData): Promise<FormState> {
  try {
    const ctx = await actionContext();
    const parsed = productSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return {
        error: "ফর্মে ভুল আছে",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
        values: keepValues(formData),
      };
    }
    const { id, ...data } = parsed.data;

    if (id) {
      const res = await prisma.product.updateMany({ where: { id, shopId: ctx.shopId }, data });
      if (res.count === 0) throw new ActionError("প্রোডাক্ট পাওয়া যায়নি");
    } else {
      await prisma.product.create({ data: { ...data, shopId: ctx.shopId } });
    }

    refreshAll();
    return { ok: true, message: id ? "আপডেট হয়েছে" : "প্রোডাক্ট যোগ হয়েছে" };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { fieldErrors: { sku: ["এই SKU আগেই আছে"] }, values: keepValues(formData) };
    }
    return { error: errorMessage(err), values: keepValues(formData) };
  }
}

export async function toggleProductAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const product = await prisma.product.findFirst({ where: { id, shopId: ctx.shopId } });
    if (!product) throw new ActionError("প্রোডাক্ট পাওয়া যায়নি");
    await prisma.product.update({ where: { id }, data: { isActive: !product.isActive } });
    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

// ─────────────── Customers ───────────────

export async function toggleBlockCustomerAction(id: string): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const customer = await prisma.customer.findFirst({ where: { id, shopId: ctx.shopId } });
    if (!customer) throw new ActionError("কাস্টমার পাওয়া যায়নি");
    await prisma.customer.update({ where: { id }, data: { isBlocked: !customer.isBlocked } });
    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function updateCustomerNoteAction(id: string, note: string): Promise<ActionResult> {
  try {
    const ctx = await actionContext();
    const text = z.string().trim().max(500).parse(note);
    const res = await prisma.customer.updateMany({
      where: { id, shopId: ctx.shopId },
      data: { note: text || null },
    });
    if (res.count === 0) throw new ActionError("কাস্টমার পাওয়া যায়নি");
    refreshAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
