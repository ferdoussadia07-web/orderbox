import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/generated/prisma/enums";

/**
 * Data Access Layer: সব query/action এখান থেকে সেশন ও শপ যাচাই করে।
 * React cache() একই রিকোয়েস্টে বারবার DB হিট ঠেকায়।
 */
export type ShopContext = {
  userId: string;
  shopId: string;
  role: Role;
  userName: string;
  shopName: string;
};

export const getShopContext = cache(async (): Promise<ShopContext | null> => {
  const session = await auth();
  const userId = session?.user?.id;
  const shopId = session?.user?.shopId;
  if (!userId || !shopId) return null;

  const membership = await prisma.membership.findUnique({
    where: { userId_shopId: { userId, shopId } },
    select: {
      role: true,
      user: { select: { name: true } },
      shop: { select: { name: true } },
    },
  });
  if (!membership) return null;

  return {
    userId,
    shopId,
    role: membership.role,
    userName: membership.user.name,
    shopName: membership.shop.name,
  };
});

/** পেজ/সার্ভার কম্পোনেন্টে: লগইন না থাকলে /login এ পাঠায় */
export async function requireShop(): Promise<ShopContext> {
  const ctx = await getShopContext();
  if (!ctx) redirect("/login");
  return ctx;
}

/** OWNER/MANAGER ছাড়া কেউ সেটিংস বদলাতে পারবে না */
export function canManage(role: Role): boolean {
  return role === "OWNER" || role === "MANAGER";
}
