import { adminApi } from "./api";
import type { PaginatedResult, Reservation } from "./types";

export interface ReservationsQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  date?: string;
}

export function fetchReservations(query: ReservationsQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value) params.set(key, String(value));
  });
  const qs = params.toString();
  return adminApi.get<PaginatedResult<Reservation>>(`/api/admin/reservations${qs ? `?${qs}` : ""}`);
}

export function updateReservationStatus(
  id: string,
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED"
) {
  return adminApi.patch<Reservation>(`/api/admin/reservations/${id}`, { status });
}
