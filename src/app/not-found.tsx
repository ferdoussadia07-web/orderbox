import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold">404</p>
      <p className="text-muted-foreground">এই পেজটা পাওয়া যায়নি।</p>
      <Button asChild>
        <Link href="/dashboard">ড্যাশবোর্ডে ফিরুন</Link>
      </Button>
    </div>
  );
}
