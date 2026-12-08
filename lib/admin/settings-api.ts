import {
  adminFetchStoreSettings,
  adminUpdateStoreSettings,
} from "@/lib/firebase/admin-service";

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
  return adminFetchStoreSettings();
}

export function updateStoreSettings(payload: Partial<StoreSettings>) {
  return adminUpdateStoreSettings(payload);
}
