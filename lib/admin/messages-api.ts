import {
  adminFetchContactMessages,
  adminMarkContactRead,
} from "@/lib/firebase/admin-service";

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
  return adminFetchContactMessages(page);
}

export function markContactRead(id: string) {
  return adminMarkContactRead(id);
}
