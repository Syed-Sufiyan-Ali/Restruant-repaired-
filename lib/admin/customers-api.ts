import { adminApi } from "./api";
import type { Customer, Order, PaginatedResult } from "./types";

export interface CustomersQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

export function fetchCustomers(query: CustomersQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search) params.set("search", query.search);
  const qs = params.toString();
  return adminApi.get<PaginatedResult<Customer>>(`/api/admin/customers${qs ? `?${qs}` : ""}`);
}

export function fetchCustomerOrders(customerId: string) {
  return adminApi.get<Order[]>(`/api/admin/customers/${encodeURIComponent(customerId)}/orders`);
}

export function updateCustomerUser(
  userId: string,
  payload: { isActive?: boolean; role?: "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "CUSTOMER" }
) {
  return adminApi.patch<{ id: string; name: string; email: string; role: string; isActive: boolean }>(
    `/api/admin/users/${userId}`,
    payload
  );
}
