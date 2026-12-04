import "server-only";
import { mapPathaoStatus } from "./status-map";
import {
  CourierError,
  type CourierClient,
  type CreateParcelInput,
  type PathaoCredentials,
} from "./types";

/**
 * Pathao Courier Merchant API (Aladdin)
 * লাইভ: https://api-hermes.pathao.com   স্যান্ডবক্স: https://courier-api-sandbox.pathao.com
 * OAuth2 password grant → Bearer token (মেয়াদ সাধারণত কয়েকদিন, তাই DB-তে ক্যাশ করা হয়)
 */
const LIVE_URL = "https://api-hermes.pathao.com";
const SANDBOX_URL = "https://courier-api-sandbox.pathao.com";

type TokenCache = {
  token: string | null;
  expiresAt: Date | null;
  /** নতুন টোকেন পেলে DB-তে সেভ করার জন্য */
  save: (token: string, expiresAt: Date) => Promise<void>;
};

type PathaoEnvelope<T> = {
  message?: string;
  type?: string;
  code?: number;
  data?: T;
  errors?: Record<string, string[]>;
};

export function createPathaoClient(
  creds: PathaoCredentials,
  opts: { sandbox: boolean; tokenCache: TokenCache },
): CourierClient {
  const baseUrl = opts.sandbox ? SANDBOX_URL : LIVE_URL;
  let token = opts.tokenCache.token;
  let expiresAt = opts.tokenCache.expiresAt;

  async function issueToken(): Promise<string> {
    const res = await fetch(`${baseUrl}/aladdin/api/v1/issue-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        username: creds.username,
        password: creds.password,
        grant_type: "password",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => null)) as {
      access_token?: string;
      expires_in?: number;
      message?: string;
    } | null;

    if (!res.ok || !body?.access_token) {
      throw new CourierError(body?.message ?? "Pathao লগইন ব্যর্থ, ক্রেডেনশিয়াল চেক করুন", body);
    }

    token = body.access_token;
    // মেয়াদ শেষের ১ ঘণ্টা আগেই নতুন টোকেন নেওয়া হবে
    expiresAt = new Date(Date.now() + ((body.expires_in ?? 3600) - 3600) * 1000);
    await opts.tokenCache.save(token, expiresAt);
    return token;
  }

  async function getToken(): Promise<string> {
    if (token && expiresAt && expiresAt.getTime() > Date.now()) return token;
    return issueToken();
  }

  async function request<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${await getToken()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...init?.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });

    if (res.status === 401 && !retried) {
      token = null;
      return request<T>(path, init, true);
    }

    const body = (await res.json().catch(() => null)) as PathaoEnvelope<T> | null;
    if (!res.ok || !body?.data) {
      const firstError = body?.errors ? Object.values(body.errors).flat()[0] : undefined;
      throw new CourierError(firstError ?? body?.message ?? `Pathao API error (${res.status})`, body);
    }
    return body.data;
  }

  return {
    provider: "PATHAO",

    async createParcel(input: CreateParcelInput) {
      const data = await request<{
        consignment_id: string;
        merchant_order_id: string;
        order_status: string;
        delivery_fee?: number;
      }>("/aladdin/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({
          store_id: Number(creds.storeId),
          merchant_order_id: input.invoice,
          recipient_name: input.recipientName.slice(0, 100),
          recipient_phone: input.recipientPhone,
          recipient_address: input.recipientAddress.slice(0, 220),
          // city/zone না দিলে Pathao ঠিকানা থেকে নিজে বের করার চেষ্টা করে
          ...(input.cityId ? { recipient_city: input.cityId } : {}),
          ...(input.zoneId ? { recipient_zone: input.zoneId } : {}),
          ...(input.areaId ? { recipient_area: input.areaId } : {}),
          delivery_type: 48, // Normal delivery
          item_type: 2, // Parcel
          special_instruction: input.note ?? "",
          item_quantity: input.itemQuantity,
          // Pathao: ০.৫ থেকে ১০ কেজি
          item_weight: Math.min(10, Math.max(0.5, input.weightKg ?? 0.5)),
          item_description: input.itemDescription,
          amount_to_collect: input.codAmount,
        }),
      });

      return {
        consignmentId: data.consignment_id,
        trackingCode: data.consignment_id,
        courierStatus: data.order_status,
        courierFee: data.delivery_fee ?? null,
        raw: data,
      };
    },

    async getStatus(consignmentId: string) {
      type Info = { order_status: string; order_status_slug?: string };
      const id = encodeURIComponent(consignmentId);
      // ডক ও লাইব্রেরিতে দুই রকম path দেখা যায়: আগে /info, না পেলে /orders/{id}
      let data: Info;
      try {
        data = await request<Info>(`/aladdin/api/v1/orders/${id}/info`);
      } catch {
        data = await request<Info>(`/aladdin/api/v1/orders/${id}`);
      }
      const raw = data.order_status_slug ?? data.order_status;
      return { courierStatus: raw, status: mapPathaoStatus(raw) };
    },

    async testConnection() {
      const data = await request<{ data?: { store_id: number; store_name: string }[] }>(
        "/aladdin/api/v1/stores",
      );
      const stores = data.data ?? [];
      const match = stores.find((s) => String(s.store_id) === creds.storeId);
      return match
        ? `সংযোগ ঠিক আছে। স্টোর: ${match.store_name}`
        : `লগইন সফল, কিন্তু Store ID ${creds.storeId} পাওয়া যায়নি। আপনার স্টোর: ${stores
            .slice(0, 5)
            .map((s) => `${s.store_name} (${s.store_id})`)
            .join(", ")}${stores.length > 5 ? ` … আরও ${stores.length - 5}টা` : ""}`;
    },
  };
}
