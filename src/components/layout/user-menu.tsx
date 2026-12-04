import { getShopContext } from "@/server/dal";
import { UserMenuClient } from "./user-menu-client";

export async function UserMenu() {
  const ctx = await getShopContext();
  if (!ctx) return null;
  return <UserMenuClient userName={ctx.userName} shopName={ctx.shopName} role={ctx.role} />;
}
