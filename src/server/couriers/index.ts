import "server-only";
import { prisma } from "@/lib/prisma";
import { decrypt, decryptJson, encrypt } from "@/lib/crypto";
import type { CourierAccount } from "@/generated/prisma/client";
import { createPathaoClient } from "./pathao";
import { createSteadfastClient } from "./steadfast";
import type { CourierClient, PathaoCredentials, SteadfastCredentials } from "./types";

export * from "./types";

/** ডাটাবেসের CourierAccount থেকে API ক্লায়েন্ট তৈরি করে */
export function getCourierClient(account: CourierAccount): CourierClient {
  switch (account.provider) {
    case "STEADFAST":
      return createSteadfastClient(decryptJson<SteadfastCredentials>(account.credentials));

    case "PATHAO":
      return createPathaoClient(decryptJson<PathaoCredentials>(account.credentials), {
        sandbox: account.isSandbox,
        tokenCache: {
          token: account.accessToken ? decrypt(account.accessToken) : null,
          expiresAt: account.tokenExpiresAt,
          save: async (token, expiresAt) => {
            await prisma.courierAccount.update({
              where: { id: account.id },
              data: { accessToken: encrypt(token), tokenExpiresAt: expiresAt },
            });
          },
        },
      });
  }
}

export function trackingUrl(
  provider: CourierAccount["provider"],
  trackingCode: string | null,
  phone?: string,
): string | null {
  if (!trackingCode) return null;
  if (provider === "STEADFAST") return `https://steadfast.com.bd/t/${trackingCode}`;
  return `https://merchant.pathao.com/tracking?consignment_id=${trackingCode}${
    phone ? `&phone=${phone}` : ""
  }`;
}
