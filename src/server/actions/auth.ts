"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { FormState } from "@/lib/action-result";
import { formToObject, keepValues } from "./_helpers";

const registerSchema = z.object({
  name: z.string().trim().min(2, "আপনার নাম লিখুন"),
  shopName: z.string().trim().min(2, "পেজ/শপের নাম লিখুন"),
  email: z.email("সঠিক ইমেইল দিন").transform((e) => e.toLowerCase()),
  password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে"),
});

function safeRedirect(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function registerAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return {
      error: "ফর্মে ভুল আছে",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values: keepValues(formData),
    };
  }
  const { name, shopName, email, password } = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return { fieldErrors: { email: ["এই ইমেইলে আগেই অ্যাকাউন্ট আছে"] }, values: keepValues(formData) };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      memberships: { create: { role: "OWNER", shop: { create: { name: shopName } } } },
    },
  });

  // signIn সফল হলে redirect throw করে, তাই এটা try/catch-এর বাইরে
  await signIn("credentials", { email, password, redirectTo: "/dashboard" });
  return null;
}

export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const data = formToObject(formData);
  try {
    await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirectTo: safeRedirect(data.next),
    });
    return null;
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "ইমেইল বা পাসওয়ার্ড ভুল", values: keepValues(formData) };
    }
    throw err; // redirect
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
