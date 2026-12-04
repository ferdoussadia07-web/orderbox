import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Brand } from "@/components/layout/brand";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLinks, SidebarNav } from "@/components/layout/sidebar-nav";
import { UserMenu } from "@/components/layout/user-menu";

/**
 * লেআউটের ফ্রেম (সাইডবার, হেডার) স্ট্যাটিক, তাই সাথে সাথে দেখা যায়।
 * সেশন-নির্ভর অংশ (ইউজার মেনু, পেজ কনটেন্ট) Suspense-এর ভেতরে স্ট্রিম হয়।
 */
export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
        <Brand />
        <Suspense fallback={<NavLinks />}>
          <SidebarNav />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur md:px-6">
          <MobileNav />
          <div className="flex-1" />
          <Suspense fallback={<Skeleton className="h-9 w-36" />}>
            <UserMenu />
          </Suspense>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
