"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { activeHref, NAV_ITEMS } from "./nav-items";

/** active লিংক ছাড়া মেনু: Suspense fallback হিসেবে static shell-এ থাকে */
export function NavLinks({ active, onNavigate }: { active?: string; onNavigate?: () => void }) {
  return (
    <nav className="grid gap-1 px-3">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            active === href && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** usePathname() রানটাইম ডাটা, তাই এটা সবসময় <Suspense>-এর ভেতরে রাখতে হয় */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return <NavLinks active={activeHref(usePathname())} onNavigate={onNavigate} />;
}
