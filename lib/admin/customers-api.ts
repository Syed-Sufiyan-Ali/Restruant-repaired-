import {
  adminFetchCustomerOrders,
  adminFetchCustomers,
  adminUpdateCustomerUser,
} from "@/lib/firebase/admin-service";

export interface CustomersQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

export function fetchCustomers(query: CustomersQuery = {}) {
  return adminFetchCustomers(query);
}

export function fetchCustomerOrders(customerId: string) {
  return adminFetchCustomerOrders(customerId);
}

export function updateCustomerUser(
  userId: string,
  payload: { isActive?: boolean; role?: "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "CUSTOMER" }
) {
  return adminUpdateCustomerUser(userId, payload);
}
