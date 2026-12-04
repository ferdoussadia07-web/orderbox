import "dotenv/config";
import { defineConfig } from "prisma/config";

// CLI (migrate, studio) এর জন্য direct connection ব্যবহার করুন।
// Neon/Supabase-এ pooled URL দিয়ে migration চলে না।
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
