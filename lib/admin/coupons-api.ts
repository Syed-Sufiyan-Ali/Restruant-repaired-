import {
  adminCreateCoupon,
  adminDeleteCoupon,
  adminFetchCoupons,
  adminUpdateCoupon,
} from "@/lib/firebase/admin-service";

export interface CouponItem {
  id: string;
  code: string;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minOrderAmount: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  _count?: { orders: number };
}

export interface CouponPayload {
  code: string;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minOrderAmount: number;
  maxUses?: number | null;
  isActive: boolean;
  expiresAt?: string | null;
}

export function fetchCoupons() {
  return adminFetchCoupons();
}

export function createCoupon(payload: CouponPayload) {
  return adminCreateCoupon(payload);
}

export function updateCoupon(id: string, payload: Partial<CouponPayload>) {
  return adminUpdateCoupon(id, payload);
}

export function deleteCoupon(id: string) {
  return adminDeleteCoupon(id);
}
