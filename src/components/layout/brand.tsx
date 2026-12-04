import Link from "next/link";
import { PackageCheck } from "lucide-react";

export function Brand() {
  return (
    <Link href="/dashboard" className="flex h-14 items-center gap-2 px-6 font-semibold">
      <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <PackageCheck className="size-4" />
      </span>
      OrderBox
    </Link>
  );
}
