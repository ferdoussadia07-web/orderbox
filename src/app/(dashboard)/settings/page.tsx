import type { Metadata } from "next";
import { canManage, requireShop } from "@/server/dal";
import { getCourierSettings, getShop } from "@/server/queries/settings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { ShopForm } from "@/components/settings/shop-form";
import { CourierForm } from "@/components/settings/courier-form";

export const metadata: Metadata = { title: "সেটিংস" };

export default async function SettingsPage() {
  const { shopId, role } = await requireShop();

  if (!canManage(role)) {
    return (
      <>
        <PageHeader title="সেটিংস" />
        <Alert>
          <AlertDescription>সেটিংস শুধু Owner/Manager বদলাতে পারবেন।</AlertDescription>
        </Alert>
      </>
    );
  }

  const [shop, couriers] = await Promise.all([getShop(shopId), getCourierSettings(shopId)]);

  return (
    <>
      <PageHeader title="সেটিংস" description="শপের তথ্য আর কুরিয়ার API" />
      <div className="grid max-w-3xl gap-4">
        <Card>
          <CardHeader>
            <CardTitle>শপের তথ্য</CardTitle>
          </CardHeader>
          <CardContent>
            <ShopForm shop={shop} />
          </CardContent>
        </Card>
        {couriers.map((c) => (
          <CourierForm key={c.provider} setting={c} />
        ))}
      </div>
    </>
  );
}
