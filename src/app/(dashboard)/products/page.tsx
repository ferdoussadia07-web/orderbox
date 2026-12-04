import type { Metadata } from "next";
import { Package, Pencil } from "lucide-react";
import { requireShop } from "@/server/dal";
import { listProducts } from "@/server/queries/products";
import { formatTaka } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductDialog } from "@/components/products/product-dialog";
import { ToggleProduct } from "@/components/products/toggle-product";

export const metadata: Metadata = { title: "প্রোডাক্ট" };

export default async function ProductsPage() {
  const { shopId } = await requireShop();
  const products = await listProducts(shopId);

  const addButton = <ProductDialog trigger={<Button>+ নতুন প্রোডাক্ট</Button>} />;

  return (
    <>
      <PageHeader
        title="প্রোডাক্ট"
        description="অর্ডার ফর্মে দ্রুত বাছাই করার জন্য প্রোডাক্ট লিস্ট"
        actions={addButton}
      />
      {products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="কোনো প্রোডাক্ট নেই"
          description="প্রোডাক্ট ছাড়াও অর্ডার নেওয়া যায় (হাতে নাম লিখে), তবে লিস্ট থাকলে দ্রুত হয়।"
          action={addButton}
        />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>নাম</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">দাম</TableHead>
                <TableHead className="text-right">বিক্রি (লাইন)</TableHead>
                <TableHead>অবস্থা</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id} className={p.isActive ? "" : "opacity-60"}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="font-mono text-xs">{p.sku ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatTaka(p.price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{p._count.orderItems}</TableCell>
                  <TableCell>
                    <Badge variant={p.isActive ? "secondary" : "outline"}>
                      {p.isActive ? "চালু" : "বন্ধ"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <ProductDialog
                      product={{ id: p.id, name: p.name, sku: p.sku, price: p.price }}
                      trigger={
                        <Button variant="ghost" size="icon-sm" aria-label="এডিট">
                          <Pencil />
                        </Button>
                      }
                    />
                    <ToggleProduct id={p.id} isActive={p.isActive} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
