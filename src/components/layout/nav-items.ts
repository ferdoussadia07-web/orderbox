import {
  LayoutDashboard,
  Package,
  PlusCircle,
  Settings,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "ড্যাশবোর্ড", icon: LayoutDashboard },
  { href: "/orders/new", label: "নতুন অর্ডার", icon: PlusCircle },
  { href: "/orders", label: "অর্ডার", icon: ShoppingBag },
  { href: "/customers", label: "কাস্টমার", icon: Users },
  { href: "/products", label: "প্রোডাক্ট", icon: Package },
  { href: "/cod", label: "COD হিসাব", icon: Wallet },
  { href: "/settings", label: "সেটিংস", icon: Settings },
] as const;

/** সবচেয়ে লম্বা মিলে যাওয়া লিংকটাই active (যাতে /orders/new এ "অর্ডার" active না হয়) */
export function activeHref(pathname: string): string | undefined {
  return NAV_ITEMS.map((i) => i.href)
    .filter((href) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
}
