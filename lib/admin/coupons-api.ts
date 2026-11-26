import { adminApi } from "./api";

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
  return adminApi.get<CouponItem[]>("/api/admin/coupons");
}

export function createCoupon(payload: CouponPayload) {
  return adminApi.post<CouponItem>("/api/admin/coupons", payload);
}

export function updateCoupon(id: string, payload: Partial<CouponPayload>) {
  return adminApi.patch<CouponItem>(`/api/admin/coupons/${id}`, payload);
}

export function deleteCoupon(id: string) {
  return adminApi.delete<null>(`/api/admin/coupons/${id}`);
}
