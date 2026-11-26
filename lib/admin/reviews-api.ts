import { adminApi } from "./api";
import type { PaginatedResult } from "./types";

export interface AdminReview {
  id: string;
  rating: number;
  comment: string | null;
  isApproved: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  menuItem: {
    id: string;
    name: string;
    slug: string;
  };
}

export function fetchAdminReviews(query: { page?: number; pageSize?: number; status?: string; search?: string } = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.status) params.set("status", query.status);
  if (query.search) params.set("search", query.search);
  const qs = params.toString();
  return adminApi.get<PaginatedResult<AdminReview>>(`/api/admin/reviews${qs ? `?${qs}` : ""}`);
}

export function updateReviewApproval(id: string, isApproved: boolean) {
  return adminApi.patch<AdminReview>(`/api/admin/reviews/${id}`, { isApproved });
}

export function deleteAdminReview(id: string) {
  return adminApi.delete<null>(`/api/admin/reviews/${id}`);
}
