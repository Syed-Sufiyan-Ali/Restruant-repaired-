import { adminApi } from "./api";
import { fetchOrders } from "./orders-api";
import type { DashboardStats, Order, RevenuePoint, TopSellingItem } from "./types";

export interface DashboardPayload {
  stats: DashboardStats;
  recentOrders: Order[];
}

export function fetchDashboardStats() {
  return adminApi.get<DashboardPayload>("/api/admin/dashboard");
}

export function fetchRevenueChart(range: "7d" | "30d" = "7d") {
  return adminApi.get<RevenuePoint[]>(`/api/admin/revenue?range=${range}`);
}

export function fetchTopSellingItems(limit = 5) {
  return adminApi.get<TopSellingItem[]>(`/api/admin/top-items?limit=${limit}`);
}

export function fetchRecentOrders(limit = 6) {
  return fetchOrders({ page: 1, pageSize: limit, sortBy: "createdAt", sortDir: "desc" });
}
