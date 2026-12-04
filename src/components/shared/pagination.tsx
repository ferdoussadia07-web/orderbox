import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** বর্তমান query string রেখে শুধু page বদলায় */
export function Pagination({
  page,
  pageCount,
  basePath,
  params,
}: {
  page: number;
  pageCount: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="flex items-center justify-end gap-2 pt-4 text-sm">
      <span className="text-muted-foreground">
        পেজ {page} / {pageCount}
      </span>
      <Button variant="outline" size="icon-sm" asChild>
        {page > 1 ? (
          <Link href={href(page - 1)} aria-label="আগের পেজ">
            <ChevronLeft />
          </Link>
        ) : (
          <span aria-disabled className="opacity-50">
            <ChevronLeft />
          </span>
        )}
      </Button>
      <Button variant="outline" size="icon-sm" asChild>
        {page < pageCount ? (
          <Link href={href(page + 1)} aria-label="পরের পেজ">
            <ChevronRight />
          </Link>
        ) : (
          <span aria-disabled className="opacity-50">
            <ChevronRight />
          </span>
        )}
      </Button>
    </div>
  );
}
