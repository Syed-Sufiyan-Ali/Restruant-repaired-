import {
  adminFetchDashboardStats,
  adminFetchRevenueChart,
  adminFetchTopSellingItems,
} from "@/lib/firebase/admin-service";
import { fetchOrders } from "./orders-api";
import type { DashboardStats, Order } from "./types";

export interface DashboardPayload {
  stats: DashboardStats;
  recentOrders: Order[];
}

export function fetchDashboardStats() {
  return adminFetchDashboardStats();
}

export function fetchRevenueChart(range: "7d" | "30d" = "7d") {
  return adminFetchRevenueChart(range);
}

export function fetchTopSellingItems(limit = 5) {
  return adminFetchTopSellingItems(limit);
}

export function fetchRecentOrders(limit = 6) {
  return fetchOrders({ page: 1, pageSize: limit, sortBy: "createdAt", sortDir: "desc" });
}
