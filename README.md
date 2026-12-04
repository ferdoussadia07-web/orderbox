# OrderBox

ফেসবুক পেজভিত্তিক (F-commerce) বিক্রেতাদের জন্য অর্ডার, কুরিয়ার আর COD হিসাব রাখার ড্যাশবোর্ড।

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind v4 · shadcn/ui · Prisma 7 + PostgreSQL · Auth.js v5 · Recharts · Vercel

## ফিচার (MVP)

| ফিচার | কোথায় |
|---|---|
| অর্ডার এন্ট্রি, ফোন দিলে আগের অর্ডার + অটো-ফিল | `/orders/new` |
| স্ট্যাটাস: Pending → Confirmed → Shipped → Delivered / Returned (টেবিল + ড্র্যাগ-ড্রপ Kanban) | `/orders` |
| Steadfast / Pathao-তে এক ক্লিকে পার্সেল বুক, webhook + cron দিয়ে অটো স্ট্যাটাস | `/orders/[id]`, `/settings` |
| COD হিসাব: পথে আছে / কুরিয়ারের কাছে আটকে / হাতে পেয়েছি | `/cod` |
| ফেক অর্ডার চেক: কাস্টমার কতবার ফেরত দিয়েছে, রিস্ক লেভেল, ব্লক | অর্ডার ফর্ম, `/customers` |
| ড্যাশবোর্ড: আজকের অর্ডার, ডেলিভারি/রিটার্ন রেট, আয়, চার্ট | `/dashboard` |

## ফোল্ডার স্ট্রাকচার

```
prisma/
  schema.prisma          # ডাটাবেস schema
  migrations/            # SQL migration (git-এ রাখুন)
  seed.ts                # ডেমো ডাটা
prisma.config.ts         # Prisma 7 config (DB URL এখানে)
vercel.json              # Cron: কুরিয়ার স্ট্যাটাস sync
src/
  auth.ts                # Auth.js: ইমেইল/পাসওয়ার্ড লগইন, JWT সেশন
  proxy.ts               # লগইন ছাড়া ড্যাশবোর্ডে ঢুকতে দেয় না (Next 16-এ middleware এর নতুন নাম)
  app/
    (auth)/login, register
    (dashboard)/         # সাইডবারসহ লেআউট
      dashboard/  orders/  orders/new/  orders/[id]/
      customers/  customers/[id]/  products/  cod/  settings/
    api/
      auth/[...nextauth]/        # Auth.js হ্যান্ডলার
      webhooks/steadfast|pathao/ # কুরিয়ার স্ট্যাটাস webhook
      cron/sync-shipments/       # Vercel Cron
  components/
    ui/                  # shadcn/ui (জেনারেটেড, সরাসরি এডিট করা যায়)
    layout/ dashboard/ orders/ customers/ products/ cod/ settings/ shared/ auth/
  server/                # শুধু সার্ভারে চলে
    dal.ts               # Data Access Layer: সেশন + শপ যাচাই (সব জায়গায় এটা দিয়ে)
    queries/             # পড়ার জন্য (Server Component থেকে)
    actions/             # লেখার জন্য Server Actions (zod ভ্যালিডেশন সহ)
    couriers/            # Steadfast, Pathao API ক্লায়েন্ট + স্ট্যাটাস ম্যাপিং
    services/            # শেয়ার্ড বিজনেস লজিক (স্ট্যাটাস বদল, শিপমেন্ট sync)
  lib/                   # ক্লায়েন্ট-সার্ভার দুদিকেই চলে: phone, format, risk, constants, crypto
  generated/prisma/      # Prisma client (জেনারেটেড, git-এ নেই)
```

**নিয়ম:** পেজ ডাটা পড়ে `server/queries` দিয়ে, বদলায় `server/actions` দিয়ে। প্রতিটা query/action `dal.ts` দিয়ে শপ যাচাই করে, তাই এক শপ অন্য শপের ডাটা দেখতে পারে না। শুধু `proxy.ts`-এর উপর ভরসা করা হয় না।

## ডাটাবেস schema (সংক্ষেপে)

```
User ─< Membership >─ Shop            (Role: OWNER / MANAGER / STAFF, একাধিক স্টাফের জন্য তৈরি)
Shop ─< Customer ─< Order ─< OrderItem >─ Product
                    Order ─< OrderEvent      (টাইমলাইন: স্ট্যাটাস বদল, কুরিয়ার আপডেট, নোট)
                    Order ── Shipment        (কুরিয়ার পার্সেল, ১টা অর্ডারে ১টা)
Shop ─< CourierAccount                        (API কী, AES-256-GCM এনক্রিপ্টেড)
Shop ─< CodPayout ─< Shipment                 (কুরিয়ার থেকে পাওয়া টাকা)
```

- টাকা সব `Int` (পূর্ণ টাকা)।
- `Customer` শপ + ফোন দিয়ে ইউনিক। ফোন সবসময় `01XXXXXXXXX` ফরম্যাটে রাখা হয় (`+880`, বাংলা অঙ্ক সব নরমালাইজ হয়)।
- `Order`-এ কাস্টমারের নাম/ঠিকানার কপি থাকে, যাতে পরে প্রোফাইল বদলালেও পুরনো অর্ডার ঠিক থাকে।
- অর্ডার নম্বর শপভিত্তিক (`#1001`, `#1002`…), `Shop.orderSeq` থেকে ট্রানজেকশনের ভেতরে নেওয়া হয়।

## লোকালি চালানো

```bash
npm install
cp .env.example .env          # তারপর মানগুলো বসান (নিচে দেখুন)
npm run db:migrate            # টেবিল তৈরি
npm run db:seed               # ডেমো ডাটা (ঐচ্ছিক)
npm run dev
```

ডেমো লগইন: `demo@orderbox.app` / `demo1234`

**ডাটাবেস না থাকলে:** `npm run db:local` চালালে একটা লোকাল Postgres (Prisma Dev) চালু হয় `localhost:51214`-এ। `.env`-এ এর URL দিন:
`postgres://postgres:postgres@localhost:51214/template1?sslmode=disable` (`DATABASE_URL` আর `DIRECT_URL` দুটোতেই)।

### Env ভ্যারিয়েবল

| নাম | কী |
|---|---|
| `DATABASE_URL` | অ্যাপের জন্য Postgres URL (Neon-এ **pooled** URL) |
| `DIRECT_URL` | migration-এর জন্য **direct** URL (Neon: `-pooler` ছাড়া; Supabase: port 5432) |
| `AUTH_SECRET` | `npx auth secret` বা `openssl rand -base64 32` |
| `ENCRYPTION_KEY` | কুরিয়ার API কী এনক্রিপ্ট করার জন্য। **একবার সেট করার পর বদলাবেন না**, বদলালে সেভ করা কী আর পড়া যাবে না |
| `CRON_SECRET` | Vercel Cron রুট সুরক্ষার জন্য |
| `PATHAO_WEBHOOK_INTEGRATION_SECRET` | Pathao webhook যাচাইয়ের হেডার মান (Pathao প্যানেল থেকে) |

## Vercel-এ deploy

1. GitHub-এ push করে Vercel-এ import করুন।
2. Neon বা Supabase থেকে DB নিয়ে উপরের সব env Vercel-এ বসান।
3. প্রথমবার লোকাল থেকে প্রোডাকশন DB-তে migration দিন: `DIRECT_URL=<prod-direct-url> npm run db:deploy`
   (অথবা Vercel build command করুন `prisma migrate deploy && npm run build`)।
4. Deploy। Cron (`vercel.json`) Hobby প্ল্যানে দিনে একবার চলে। Pro প্ল্যানে schedule বাড়িয়ে `0 */2 * * *` করতে পারেন। আসল ভরসা webhook-এ।

## কুরিয়ার সেটআপ

`/settings`-এ API কী দিন → **কানেকশন টেস্ট** চাপুন → নিচে দেখানো Webhook URL ও Secret কুরিয়ার প্যানেলে বসান।

- **Steadfast:** Merchant panel → API → API Key/Secret Key। Webhook-এ Auth token হিসেবে secret দিন।
- **Pathao:** Merchant panel → Developer's API → Client ID/Secret, লগইন ইমেইল/পাসওয়ার্ড, Store ID। টেস্টের জন্য "Sandbox" টিক দিন।

বুকিং শুধু **Confirmed** অর্ডারে হয়। ডেলিভারি/ফেরতের খবর webhook-এ এলে অর্ডারের স্ট্যাটাস নিজে থেকেই বদলে যায়। "কুরিয়ার sync" বাটন বা cron দিয়েও টেনে আনা যায়।

> কুরিয়ারের API মাঝে মাঝে বদলায়। প্রোডাকশনে যাওয়ার আগে অফিশিয়াল ডক দেখে `src/server/couriers/*.ts`-এর endpoint আর ফিল্ড মিলিয়ে নিন। Steadfast-এর base URL `STEADFAST_BASE_URL` env দিয়ে বদলানো যায়।

## ফেক অর্ডার রিস্ক কিভাবে হিসাব হয়

`src/lib/risk.ts`: শুধু শেষ হওয়া অর্ডার (Delivered + Returned) দেখা হয়।
- **হাই রিস্ক:** ২+ বার ফেরত এবং সাকসেস রেট ৫০%-এর কম → অগ্রিম ডেলিভারি চার্জ নিন
- **সাবধান:** ১+ বার ফেরত এবং সাকসেস রেট ৮০%-এর কম
- **নিরাপদ / নতুন / ব্লকড**

নিয়ম বদলাতে চাইলে শুধু এই ফাইলটা এডিট করলেই হবে।

## স্ক্রিপ্ট

| কমান্ড | কাজ |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` | টাইপ ও লিন্ট চেক |
| `npm run db:migrate` | schema বদলানোর পর নতুন migration |
| `npm run db:deploy` | প্রোডাকশনে migration |
| `npm run db:seed` / `db:studio` / `db:local` | ডেমো ডাটা / DB ব্রাউজার / লোকাল Postgres |

## পরের ধাপ (Roadmap)

- **ইনভয়েস/লেবেল প্রিন্ট:** `orders/[id]/print` রুট + `@media print` CSS
- **SMS:** `server/services/sms.ts` (যেমন BulkSMSBD/SSL Wireless), `changeOrderStatus()` থেকে কল করুন
- **একাধিক স্টাফ:** schema-তে `Membership.role` আছে, শুধু ইনভাইট UI বাকি
- **স্টক:** `Product.stock` ফিল্ড আছে (`null` = ট্র্যাক হচ্ছে না), `createOrderAction`-এ decrement যোগ করুন
- **বাল্ক বুকিং:** Confirmed কলাম থেকে একসাথে অনেক পার্সেল বুক
