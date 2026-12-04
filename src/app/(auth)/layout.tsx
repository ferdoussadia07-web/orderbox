import { PackageCheck } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-6">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <PackageCheck className="size-5" />
        </span>
        OrderBox
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
