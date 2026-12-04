"use client";

import { useTransition } from "react";
import { Loader2, LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { logoutAction } from "@/server/actions/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenuClient({
  userName,
  shopName,
  role,
}: {
  userName: string;
  shopName: string;
  role: string;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [loggingOut, startLogout] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2">
          <Avatar className="size-7">
            <AvatarFallback className="text-xs">{userName.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <span className="hidden text-left leading-tight sm:block">
            <span className="block text-sm font-medium">{shopName}</span>
            <span className="block text-xs text-muted-foreground">{userName}</span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-medium">{userName}</div>
          <div className="text-xs text-muted-foreground">{role}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          {resolvedTheme === "dark" ? <Sun /> : <Moon />}
          {resolvedTheme === "dark" ? "লাইট মোড" : "ডার্ক মোড"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* মেনু সিলেক্টের সাথে সাথে বন্ধ হয়, তাই ভেতরে <form> রাখলে সাবমিট হারিয়ে যেতে পারে।
            সরাসরি action কল করা হয়। */}
        <DropdownMenuItem
          disabled={loggingOut}
          onSelect={() => startLogout(() => logoutAction())}
        >
          {loggingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
          লগআউট
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
