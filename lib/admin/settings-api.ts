import { adminApi } from "./api";

export interface StoreSettings {
  id: string;
  restaurantName: string;
  tagline: string;
  phone: string;
  secondaryPhone: string;
  email: string;
  address: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  taxRate: number;
  openingHours: string;
  announcementBanner: string;
  acceptingOrders: boolean;
  acceptingReservations: boolean;
}

export function fetchStoreSettings() {
  return adminApi.get<StoreSettings>("/api/admin/settings");
}

export function updateStoreSettings(payload: Partial<StoreSettings>) {
  return adminApi.patch<StoreSettings>("/api/admin/settings", payload);
}
