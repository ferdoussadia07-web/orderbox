import "server-only";
import { mapSteadfastStatus } from "./status-map";
import {
  CourierError,
  type CourierClient,
  type CreateParcelInput,
  type SteadfastCredentials,
} from "./types";

/**
 * Steadfast Courier API v1
 * ডক: https://portal.packzy.com/api/v1  (Steadfast merchant panel → API)
 * Headers: Api-Key, Secret-Key
 */
const BASE_URL = process.env.STEADFAST_BASE_URL ?? "https://portal.packzy.com/api/v1";

type SteadfastCreateResponse = {
  status: number;
  message?: string;
  errors?: Record<string, string[]>;
  consignment?: {
    consignment_id: number;
    invoice: string;
    tracking_code: string;
    status: string;
    cod_amount: number;
  };
};

export function createSteadfastClient(creds: SteadfastCredentials): CourierClient {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        "Api-Key": creds.apiKey,
        "Secret-Key": creds.secretKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...init?.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });

    const body = (await res.json().catch(() => null)) as T | null;
    if (!res.ok || !body) {
      throw new CourierError(`Steadfast API error (${res.status})`, body);
    }
    return body;
  }

  return {
    provider: "STEADFAST",

    async createParcel(input: CreateParcelInput) {
      const body = await request<SteadfastCreateResponse>("/create_order", {
        method: "POST",
        body: JSON.stringify({
          invoice: input.invoice,
          recipient_name: input.recipientName,
          recipient_phone: input.recipientPhone,
          recipient_address: input.recipientAddress.slice(0, 250),
          cod_amount: input.codAmount,
          note: input.note ?? "",
          item_description: input.itemDescription,
        }),
      });

      if (body.status !== 200 || !body.consignment) {
        const firstError = body.errors ? Object.values(body.errors).flat()[0] : undefined;
        throw new CourierError(firstError ?? body.message ?? "Steadfast-এ পার্সেল বুক হয়নি", body);
      }

      return {
        consignmentId: String(body.consignment.consignment_id),
        trackingCode: body.consignment.tracking_code ?? null,
        courierStatus: body.consignment.status,
        courierFee: null,
        raw: body,
      };
    },

    async getStatus(consignmentId: string) {
      const body = await request<{ status: number; delivery_status?: string }>(
        `/status_by_cid/${encodeURIComponent(consignmentId)}`,
      );
      if (!body.delivery_status) throw new CourierError("Steadfast স্ট্যাটাস পাওয়া যায়নি", body);
      return {
        courierStatus: body.delivery_status,
        status: mapSteadfastStatus(body.delivery_status),
      };
    },

    async testConnection() {
      const body = await request<{ status: number; current_balance?: number }>("/get_balance");
      return `সংযোগ ঠিক আছে। ব্যালেন্স: ৳${body.current_balance ?? 0}`;
    },
  };
}
