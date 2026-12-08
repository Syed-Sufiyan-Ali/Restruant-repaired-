import {
  adminFetchReservations,
  adminUpdateReservationStatus,
} from "@/lib/firebase/admin-service";

export interface ReservationsQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  date?: string;
}

export function fetchReservations(query: ReservationsQuery = {}) {
  return adminFetchReservations(query);
}

export function updateReservationStatus(
  id: string,
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED"
) {
  return adminUpdateReservationStatus(id, status);
}
