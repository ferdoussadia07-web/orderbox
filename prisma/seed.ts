/**
 * ডেমো ডাটা: npm run db:seed
 * লগইন: demo@orderbox.app / demo1234
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { OrderStatus, ShipmentStatus } from "../src/generated/prisma/enums";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

const NAMES = [
  "রাকিব হাসান", "সুমাইয়া আক্তার", "তানভীর আহমেদ", "নুসরাত জাহান", "মেহেদী হাসান",
  "ফারজানা ইসলাম", "আরিফুল ইসলাম", "সাদিয়া রহমান", "ইমরান হোসেন", "তাসলিমা বেগম",
  "জুবায়ের আলম", "রুমানা পারভীন",
];
const AREAS = [
  "বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা",
  "মিরপুর ১০, সেকশন ৬, ঢাকা",
  "আগ্রাবাদ, চট্টগ্রাম",
  "জিন্দাবাজার, সিলেট",
  "উত্তরা সেক্টর ৭, ঢাকা",
  "সাহেব বাজার, রাজশাহী",
  "খালিশপুর, খুলনা",
  "কোতোয়ালি, কুমিল্লা",
];

// নির্দিষ্ট সিডে র‍্যান্ডম, যাতে প্রতিবার একই ডাটা হয়
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

async function main() {
  const email = "demo@orderbox.app";
  await prisma.user.deleteMany({ where: { email } });
  await prisma.shop.deleteMany({ where: { name: "ডেমো ফ্যাশন হাউস" } });

  const user = await prisma.user.create({
    data: {
      name: "ডেমো মালিক",
      email,
      passwordHash: await bcrypt.hash("demo1234", 10),
      memberships: {
        create: {
          role: "OWNER",
          shop: { create: { name: "ডেমো ফ্যাশন হাউস", phone: "01700000000", address: "মিরপুর, ঢাকা" } },
        },
      },
    },
    include: { memberships: true },
  });
  const shopId = user.memberships[0].shopId;

  const products = await Promise.all(
    [
      { name: "জামদানি শাড়ি", price: 2450, sku: "SR-01" },
      { name: "থ্রি-পিস (কটন)", price: 1350, sku: "TP-02" },
      { name: "পাঞ্জাবি", price: 1150, sku: "PJ-03" },
      { name: "হিজাব সেট", price: 450, sku: "HJ-04" },
      { name: "কুর্তি", price: 850, sku: "KT-05" },
    ].map((p) => prisma.product.create({ data: { ...p, shopId } })),
  );

  const customers = await Promise.all(
    NAMES.map((name, i) =>
      prisma.customer.create({
        data: {
          shopId,
          name,
          phone: `017${String(10000000 + i * 7919).slice(0, 8)}`,
          address: pick(AREAS),
        },
      }),
    ),
  );
  // দুইজন কাস্টমার প্রায়ই ফেরত দেয়: ফেক অর্ডার ডেমো
  const returners = new Set([customers[3].id, customers[8].id]);

  let orderSeq = 1000;
  const now = Date.now();

  for (let i = 0; i < 70; i++) {
    const customer = pick(customers);
    const ageDays = Math.floor(rand() * 20);
    const createdAt = new Date(now - ageDays * 86_400_000 - Math.floor(rand() * 10) * 3_600_000);

    const product = pick(products);
    const qty = rand() < 0.8 ? 1 : 2;
    const subtotal = product.price * qty;
    const deliveryCharge = customer.address?.includes("ঢাকা") ? 60 : 120;
    const codAmount = subtotal + deliveryCharge;

    // পুরনো অর্ডার শেষ ধাপে, নতুনগুলো শুরুতে
    let status: OrderStatus;
    if (ageDays <= 1) status = pick<OrderStatus>(["PENDING", "PENDING", "CONFIRMED"]);
    else if (ageDays <= 3) status = pick<OrderStatus>(["CONFIRMED", "SHIPPED", "SHIPPED"]);
    else if (returners.has(customer.id)) status = pick<OrderStatus>(["RETURNED", "RETURNED", "DELIVERED"]);
    else status = pick<OrderStatus>(["DELIVERED", "DELIVERED", "DELIVERED", "DELIVERED", "RETURNED", "CANCELLED"]);

    orderSeq++;
    const shipped = status === "SHIPPED" || status === "DELIVERED" || status === "RETURNED";
    const provider = rand() < 0.6 ? "STEADFAST" : "PATHAO";
    const shipmentStatus: ShipmentStatus =
      status === "DELIVERED" ? "DELIVERED" : status === "RETURNED" ? "RETURNED" : "IN_TRANSIT";
    const later = (d: number) => new Date(createdAt.getTime() + d * 86_400_000);

    await prisma.order.create({
      data: {
        shopId,
        orderNumber: orderSeq,
        customerId: customer.id,
        customerName: customer.name,
        phone: customer.phone,
        address: customer.address ?? "",
        status,
        source: pick(["FACEBOOK", "FACEBOOK", "WHATSAPP", "INSTAGRAM"] as const),
        subtotal,
        deliveryCharge,
        codAmount,
        createdById: user.id,
        createdAt,
        confirmedAt: status !== "PENDING" && status !== "CANCELLED" ? later(0.1) : null,
        shippedAt: shipped ? later(0.5) : null,
        deliveredAt: status === "DELIVERED" ? later(2) : null,
        returnedAt: status === "RETURNED" ? later(3) : null,
        cancelledAt: status === "CANCELLED" ? later(0.2) : null,
        items: {
          create: { productId: product.id, name: product.name, unitPrice: product.price, quantity: qty },
        },
        events: {
          create: [
            { type: "CREATED", toStatus: "PENDING", message: "অর্ডার তৈরি", createdAt, userId: user.id },
            ...(status !== "PENDING"
              ? [{ type: "STATUS_CHANGE", toStatus: status, message: `→ ${status}`, createdAt: later(1) }]
              : []),
          ],
        },
        ...(shipped
          ? {
              shipment: {
                create: {
                  shopId,
                  provider,
                  consignmentId: `DEMO${orderSeq}`,
                  trackingCode: `DEMO${orderSeq}`,
                  status: shipmentStatus,
                  courierStatus: shipmentStatus.toLowerCase(),
                  codAmount,
                  collectedAmount: status === "DELIVERED" ? codAmount : 0,
                  courierFee: deliveryCharge === 60 ? 70 : 130,
                  bookedAt: later(0.5),
                },
              },
            }
          : {}),
      },
    });
  }

  await prisma.shop.update({ where: { id: shopId }, data: { orderSeq } });

  // পুরনো ডেলিভারির একটা অংশ পেমেন্ট হয়ে গেছে
  const oldDelivered = await prisma.shipment.findMany({
    where: { shopId, status: "DELIVERED", provider: "STEADFAST", bookedAt: { lt: new Date(now - 10 * 86_400_000) } },
  });
  if (oldDelivered.length) {
    const payout = await prisma.codPayout.create({
      data: {
        shopId,
        provider: "STEADFAST",
        amount: oldDelivered.reduce((s, x) => s + x.collectedAmount - x.courierFee, 0),
        reference: "SF-INV-DEMO-1",
        paidAt: new Date(now - 5 * 86_400_000),
      },
    });
    await prisma.shipment.updateMany({
      where: { id: { in: oldDelivered.map((s) => s.id) } },
      data: { payoutId: payout.id },
    });
  }

  console.log(`✅ ডেমো ডাটা তৈরি। লগইন: ${email} / demo1234`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
