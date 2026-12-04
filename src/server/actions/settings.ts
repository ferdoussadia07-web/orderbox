"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { decryptJson, encryptJson } from "@/lib/crypto";
import type { ActionResult, FormState } from "@/lib/action-result";
import { CourierProvider } from "@/generated/prisma/enums";
import { getCourierClient } from "@/server/couriers";
import {
  ActionError,
  actionContext,
  errorMessage,
  formToObject,
  keepValues,
  refreshAll,
} from "./_helpers";

const shopSchema = z.object({
  name: z.string().trim().min(2, "শপের নাম দিন"),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().max(300).optional(),
});

export async function updateShopAction(_: FormState, formData: FormData): Promise<FormState> {
  try {
    const ctx = await actionContext({ manage: true });
    const parsed = shopSchema.safeParse(formToObject(formData));
    if (!parsed.success) {
      return {
        error: "ফর্মে ভুল আছে",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
        values: keepValues(formData),
      };
    }
    await prisma.shop.update({
      where: { id: ctx.shopId },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
      },
    });
    refreshAll();
    return { ok: true, message: "সেভ হয়েছে" };
  } catch (err) {
    return { error: errorMessage(err), values: keepValues(formData) };
  }
}

/** প্রতিটা কুরিয়ারের কোন কোন ফিল্ড লাগে */
const REQUIRED_FIELDS: Record<CourierProvider, string[]> = {
  STEADFAST: ["apiKey", "secretKey"],
  PATHAO: ["clientId", "clientSecret", "username", "password", "storeId"],
};

/** সিক্রেট কখনো ক্লায়েন্টে ফেরত পাঠানো হয় না */
const SECRET_FIELDS = ["apiKey", "secretKey", "clientId", "clientSecret"];

/**
 * কুরিয়ার ক্রেডেনশিয়াল সেভ। আপডেটের সময় খালি রাখা ফিল্ড আগের মানই রাখে
 * (যাতে প্রতিবার সিক্রেট আবার লিখতে না হয়)।
 */
export async function saveCourierAction(_: FormState, formData: FormData): Promise<FormState> {
  try {
    const ctx = await actionContext({ manage: true });
    const raw = formToObject(formData);
    const provider = z.enum(CourierProvider).parse(raw.provider);

    const existing = await prisma.courierAccount.findUnique({
      where: { shopId_provider: { shopId: ctx.shopId, provider } },
    });
    const previous = existing ? decryptJson<Record<string, string>>(existing.credentials) : {};

    const credentials: Record<string, string> = {};
    for (const field of REQUIRED_FIELDS[provider]) {
      const value = raw[field]?.trim() || previous[field];
      if (!value) {
        return { fieldErrors: { [field]: ["এই ফিল্ড দরকার"] }, values: keepValues(formData, SECRET_FIELDS) };
      }
      credentials[field] = value;
    }

    const data = {
      credentials: encryptJson(credentials),
      isActive: raw.isActive === "on",
      isSandbox: raw.isSandbox === "on",
      // ক্রেডেনশিয়াল বদলালে পুরনো টোকেন বাতিল
      accessToken: null,
      tokenExpiresAt: null,
    };

    await prisma.courierAccount.upsert({
      where: { shopId_provider: { shopId: ctx.shopId, provider } },
      create: { shopId: ctx.shopId, provider, ...data },
      update: data,
    });

    refreshAll();
    return { ok: true, message: "সেভ হয়েছে" };
  } catch (err) {
    return { error: errorMessage(err), values: keepValues(formData, SECRET_FIELDS) };
  }
}

export async function testCourierAction(provider: CourierProvider): Promise<ActionResult<string>> {
  try {
    const ctx = await actionContext({ manage: true });
    const account = await prisma.courierAccount.findUnique({
      where: { shopId_provider: { shopId: ctx.shopId, provider } },
    });
    if (!account) throw new ActionError("আগে ক্রেডেনশিয়াল সেভ করুন");
    const message = await getCourierClient(account).testConnection();
    return { ok: true, data: message };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
