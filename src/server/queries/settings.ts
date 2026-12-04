import "server-only";
import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";
import type { CourierProvider } from "@/generated/prisma/enums";

export async function getShop(shopId: string) {
  return prisma.shop.findUniqueOrThrow({
    where: { id: shopId },
    select: { id: true, name: true, phone: true, address: true },
  });
}

function mask(value: string | undefined) {
  if (!value) return "";
  return value.length <= 6 ? "••••" : `${value.slice(0, 3)}••••${value.slice(-3)}`;
}

/** ক্লায়েন্টে কখনো আসল সিক্রেট পাঠানো হয় না, শুধু মাস্ক করা অংশ */
export async function getCourierSettings(shopId: string) {
  const accounts = await prisma.courierAccount.findMany({ where: { shopId } });

  return (["STEADFAST", "PATHAO"] as CourierProvider[]).map((provider) => {
    const acc = accounts.find((a) => a.provider === provider);
    if (!acc) return { provider, configured: false as const };

    let preview: Record<string, string> = {};
    try {
      const creds = decryptJson<Record<string, string>>(acc.credentials);
      preview = Object.fromEntries(
        Object.entries(creds).map(([k, v]) => [k, k === "storeId" || k === "username" ? v : mask(v)]),
      );
    } catch {
      preview = { error: "ডিক্রিপ্ট করা যায়নি (ENCRYPTION_KEY বদলেছে?)" };
    }

    return {
      provider,
      configured: true as const,
      isActive: acc.isActive,
      isSandbox: acc.isSandbox,
      webhookSecret: acc.webhookSecret,
      preview,
    };
  });
}

export type CourierSetting = Awaited<ReturnType<typeof getCourierSettings>>[number];
