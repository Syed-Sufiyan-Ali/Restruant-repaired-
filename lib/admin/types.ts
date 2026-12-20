// Field names mirror the existing backend exactly (never renamed) so these
// types can be dropped in wherever the real API response shapes are confirmed.

export type LoadState<T> =
  | { status: "loading"; data: null; message?: undefined }
  | { status: "error"; data: null; message: string }
  | { status: "success"; data: T; message?: undefined };

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type OrderStatus = "PENDING" | "CONFIRMED" | "PREPARING" | "ON_THE_WAY" | "DELIVERED" | "CANCELLED";

export interface OrderTimelineEntry {
  status: string;
  createdAt: string;
  note?: string;
}

export interface OrderItemSize {
  id: string;
  label: string;
}

export interface OrderItemAddon {
  id: string;
  label: string;
  price: number;
}

export interface OrderItem {
  id: string;
  menuItem: {
    id: string;
    name: string;
    images?: {
      id: string;
      url: string;
      isPrimary: boolean;
    }[];
  };
  size?: OrderItemSize | null;
  addons?: OrderItemAddon[];
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderCoupon {
  id: string;
  code: string;
  type: string;
  value: number;
}

export interface OrderAddress {
  id: string;
  label?: string;
  street: string;
  area?: string;
  city?: string;
  isDefault?: boolean;
}

export interface OrderUser {
  id?: string;
  name: string;
  phone?: string | null;
  email?: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus | string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  estimatedTime?: string | null;
  guestName?: string | null;
  guestPhone?: string | null;
  guestAddress?: string | null;
  address?: OrderAddress | null;
  items: OrderItem[];
  timeline: OrderTimelineEntry[];
  coupon?: OrderCoupon | null;
  user?: OrderUser | null;
  customer?: OrderUser | null;
  type?: string;
  source?: string | null;
  tableNumber?: string | null;
  note?: string | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  cashierEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  role?: string;
  isActive?: boolean;
  isGuest: boolean;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt?: string | null;
  createdAt?: string | null;
}

export type ReservationStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface Reservation {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  partySize: number;
  date: string;
  time: string;
  status: ReservationStatus | string;
  note?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface DashboardStats {
  totalOrders?: number;
  todayRevenue: number;
  totalRevenue?: number;
  todayOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  deliveredToday: number;
  totalCustomers: number;
  reservationsToday: number;
  paymentStatus?: string;
  paidAt?: string | null;
}

export interface RevenuePoint {
  date: string;
  revenue: number;
  orders?: number;
}

export interface TopSellingItem {
  id: string;
  name: string;
  unitsSold: number;
  revenue: number;
  image?: string;
}
