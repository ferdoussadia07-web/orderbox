import type { CourierProvider, ShipmentStatus } from "@/generated/prisma/enums";

export type SteadfastCredentials = {
  apiKey: string;
  secretKey: string;
};

export type PathaoCredentials = {
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  storeId: string;
};

export type CourierCredentials = SteadfastCredentials | PathaoCredentials;

export type CreateParcelInput = {
  /** আমাদের অর্ডার নম্বর, কুরিয়ারে invoice / merchant_order_id হিসেবে যায় */
  invoice: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmount: number;
  itemDescription: string;
  itemQuantity: number;
  note?: string;
  /** Pathao-র জন্য ঐচ্ছিক */
  weightKg?: number;
  cityId?: number;
  zoneId?: number;
  areaId?: number;
};

export type CreateParcelResult = {
  consignmentId: string;
  trackingCode: string | null;
  courierStatus: string;
  courierFee: number | null;
  raw: unknown;
};

export type ParcelStatusResult = {
  courierStatus: string;
  status: ShipmentStatus;
  collectedAmount?: number;
  courierFee?: number;
};

export interface CourierClient {
  provider: CourierProvider;
  createParcel(input: CreateParcelInput): Promise<CreateParcelResult>;
  getStatus(consignmentId: string): Promise<ParcelStatusResult>;
  /** ক্রেডেনশিয়াল ঠিক আছে কিনা যাচাই (সেটিংস পেজে "Test" বাটন) */
  testConnection(): Promise<string>;
}

export class CourierError extends Error {
  constructor(
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "CourierError";
  }
}
