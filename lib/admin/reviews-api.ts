import {
  adminDeleteReview,
  adminFetchReviews,
  adminUpdateReviewApproval,
} from "@/lib/firebase/admin-service";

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

export function fetchAdminReviews(
  query: { page?: number; pageSize?: number; status?: string; search?: string } = {}
) {
  return adminFetchReviews(query);
}

export function updateReviewApproval(id: string, isApproved: boolean) {
  return adminUpdateReviewApproval(id, isApproved);
}

export function deleteAdminReview(id: string) {
  return adminDeleteReview(id);
}
