import { adminApi } from "./api";

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function fetchContactMessages(page = 1) {
  return adminApi.get<{
    messages: ContactMessageItem[];
    total: number;
    page: number;
    totalPages: number;
  }>(`/api/admin/contact?page=${page}`);
}

export function markContactRead(id: string) {
  return adminApi.patch<ContactMessageItem>(`/api/admin/contact/${id}`);
}
