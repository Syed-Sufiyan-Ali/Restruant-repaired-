import {
  adminFetchOrder,
  adminFetchOrders,
  adminUpdateOrderPaymentStatus,
  adminUpdateOrderStatus,
} from "@/lib/firebase/admin-service";

export interface OrdersQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export function fetchOrders(query: OrdersQuery = {}) {
  return adminFetchOrders(query);
}

export function fetchOrder(id: string) {
  return adminFetchOrder(id);
}

export function updateOrderStatus(id: string, status: string) {
  return adminUpdateOrderStatus(id, status);
}

export function updateOrderPaymentStatus(id: string, paymentStatus: string) {
  return adminUpdateOrderPaymentStatus(id, paymentStatus);
}