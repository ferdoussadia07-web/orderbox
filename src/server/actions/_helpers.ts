import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canManage, getShopContext, type ShopContext } from "@/server/dal";

export class ActionError extends Error {}

/** Server action-এর ভেতরে সেশন যাচাই। proxy-র উপর নির্ভর না করে প্রতিটা action নিজে যাচাই করে। */
export async function actionContext(opts: { manage?: boolean } = {}): Promise<ShopContext> {
  const ctx = await getShopContext();
  if (!ctx) throw new ActionError("সেশন শেষ হয়ে গেছে, আবার লগইন করুন");
  if (opts.manage && !canManage(ctx.role)) {
    throw new ActionError("এই কাজের অনুমতি আপনার নেই");
  }
  return ctx;
}

/** ডাটা বদলের পর সব পেজের ক্যাশ রিফ্রেশ */
export function refreshAll() {
  revalidatePath("/", "layout");
}

export function errorMessage(err: unknown): string {
  if (err instanceof ActionError) return err.message;
  if (err instanceof z.ZodError) return err.issues[0]?.message ?? "ইনপুট ঠিক নেই";
  if (err instanceof Error && err.name === "CourierError") return err.message;
  console.error(err);
  return "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন";
}

/** পাসওয়ার্ড/সিক্রেট বাদ দিয়ে ফর্মের মান (এরর হলে ফর্মে আবার বসানোর জন্য) */
export function keepValues(formData: FormData, omit: string[] = []): Record<string, string> {
  const values = formToObject(formData);
  for (const key of ["password", ...omit]) delete values[key];
  return values;
}

export function formToObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string") obj[k] = v;
  return obj;
}
