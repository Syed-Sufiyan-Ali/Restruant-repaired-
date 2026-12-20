"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { ApiResponse } from "@/lib/admin/api";
import type { CouponItem, CouponPayload } from "@/lib/admin/coupons-api";
import type {
  CategoryPayload,
  MenuCategory,
  MenuItem,
  MenuItemImage,
  MenuItemPayload,
} from "@/lib/admin/menu-api";
import type { ContactMessageItem } from "@/lib/admin/messages-api";
import type { OrdersQuery } from "@/lib/admin/orders-api";
import type { ReservationsQuery } from "@/lib/admin/reservations-api";
import type { AdminReview } from "@/lib/admin/reviews-api";
import type { StoreSettings } from "@/lib/admin/settings-api";
import type {
  Customer,
  DashboardStats,
  Order,
  OrderTimelineEntry,
  PaginatedResult,
  Reservation,
  RevenuePoint,
  TopSellingItem,
} from "@/lib/admin/types";
import { auth, db, getFirebaseErrorCode, getReadableFirebaseError, toIsoString } from "./client";
import { DEFAULT_STORE_SETTINGS } from "./seed-catalog";

export interface AnalyticsPayload {
  range: string;
  summary: {
    totalRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    completionRate: number;
  };
  revenueSeries: RevenuePoint[];
  statusBreakdown: { status: string; count: number }[];
  paymentBreakdown: { method: string; count: number; revenue: number }[];
  typeBreakdown: { type: string; count: number }[];
}

const LEGACY_POS_META_RE =
  /^\[POS\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|([^\]]*)\]\s?([\s\S]*)$/;

function encodeLegacyPosNote(meta: {
  type: "DINE_IN" | "PICKUP" | "DELIVERY";
  paymentMethod: "cash" | "card" | "jazzcash" | "easypaisa" | "cod";
  tableNumber: string | null;
  cashTendered: number | null;
  changeDue: number | null;
  cashierEmail: string | null;
  note: string | null;
}): string {
  const safe = (v: string | null | undefined) => (v ?? "").replace(/[\|\]]/g, "/").trim();
  const header = `[POS|${meta.type}|${meta.paymentMethod}|${safe(meta.tableNumber)}|${
    meta.cashTendered != null ? meta.cashTendered : ""
  }|${meta.changeDue != null ? meta.changeDue : ""}|${safe(meta.cashierEmail)}]`;
  const cleanNote = meta.note?.trim() ?? "";
  if (!cleanNote) return header.slice(0, 500);
  const remaining = Math.max(0, 500 - header.length - 1);
  return `${header} ${cleanNote.slice(0, remaining)}`;
}

function parseLegacyPosNote(rawNote: unknown): {
  isPos: boolean;
  type?: string;
  paymentMethod?: string;
  tableNumber?: string | null;
  cashTendered?: number | null;
  changeDue?: number | null;
  cashierEmail?: string | null;
  cleanNote: string | null;
} {
  if (typeof rawNote !== "string") return { isPos: false, cleanNote: null };
  const match = rawNote.match(LEGACY_POS_META_RE);
  if (!match) return { isPos: false, cleanNote: rawNote || null };
  const [, rawType, rawMethod, rawTable, rawCash, rawChange, rawEmail, rest] = match;
  const parsedCash = rawCash ? Number(rawCash) : NaN;
  const parsedChange = rawChange ? Number(rawChange) : NaN;
  return {
    isPos: true,
    type: rawType || undefined,
    paymentMethod: rawMethod || undefined,
    tableNumber: rawTable || null,
    cashTendered: Number.isFinite(parsedCash) ? parsedCash : null,
    changeDue: Number.isFinite(parsedChange) ? parsedChange : null,
    cashierEmail: rawEmail || null,
    cleanNote: rest?.trim() ? rest.trim() : null,
  };
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const hasExplicitSource = typeof data.source === "string" && data.source.length > 0;
  const legacyMeta = hasExplicitSource ? null : parseLegacyPosNote(data.note);
  const isLegacyPos = Boolean(legacyMeta?.isPos);

  return {
    id,
    orderNumber: String(data.orderNumber ?? id),
    status: String(data.status ?? "PENDING"),
    paymentMethod:
      isLegacyPos && legacyMeta?.paymentMethod
        ? legacyMeta.paymentMethod
        : String(data.paymentMethod ?? "cod"),
    paymentStatus: String(data.paymentStatus ?? "UNPAID"),
    subtotal: Number(data.subtotal ?? 0),
    discountAmount: Number(data.discountAmount ?? 0),
    deliveryFee: Number(data.deliveryFee ?? 0),
    taxAmount: Number(data.taxAmount ?? 0),
    totalAmount: Number(data.totalAmount ?? 0),
    estimatedTime: data.estimatedTime ? String(data.estimatedTime) : null,
    guestName: data.guestName ? String(data.guestName) : null,
    guestPhone: data.guestPhone && data.guestPhone !== "N/A" ? String(data.guestPhone) : null,
    guestAddress: data.guestAddress ? String(data.guestAddress) : null,
    address: (data.address as Order["address"]) ?? null,
    items: Array.isArray(data.items) ? (data.items as Order["items"]) : [],
    timeline: Array.isArray(data.timeline) ? (data.timeline as OrderTimelineEntry[]) : [],
    coupon: (data.coupon as Order["coupon"]) ?? null,
    user: (data.user as Order["user"]) ?? null,
    customer: (data.user as Order["user"]) ?? null,
    type:
      isLegacyPos && legacyMeta?.type
        ? legacyMeta.type
        : data.type
        ? String(data.type)
        : undefined,
    source: hasExplicitSource ? String(data.source) : isLegacyPos ? "POS" : null,
    tableNumber: data.tableNumber
      ? String(data.tableNumber)
      : isLegacyPos
      ? legacyMeta?.tableNumber ?? null
      : null,
    note: isLegacyPos
      ? legacyMeta?.cleanNote ?? null
      : data.note
      ? String(data.note)
      : null,
    cashTendered:
      typeof data.cashTendered === "number"
        ? data.cashTendered
        : isLegacyPos
        ? legacyMeta?.cashTendered ?? null
        : null,
    changeDue:
      typeof data.changeDue === "number"
        ? data.changeDue
        : isLegacyPos
        ? legacyMeta?.changeDue ?? null
        : null,
    cashierEmail: data.cashierEmail
      ? String(data.cashierEmail)
      : isLegacyPos
      ? legacyMeta?.cashierEmail ?? null
      : null,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

async function getAllOrdersSorted(): Promise<Order[]> {
  const snap = await getDocs(collection(db, "orders"));
  return snap.docs
    .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// ─── Dashboard & Analytics ─────────────────────────────────────────────────────

export async function adminFetchDashboardStats(): Promise<
  ApiResponse<{ stats: DashboardStats; recentOrders: Order[] }>
> {
  try {
    const [orders, usersSnap, reservationsSnap] = await Promise.all([
      getAllOrdersSorted(),
      getDocs(collection(db, "users")),
      getDocs(collection(db, "reservations")),
    ]);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayOrdersList = orders.filter((o) => o.createdAt.slice(0, 10) === todayStr);
    const todayRevenue = todayOrdersList
      .filter((o) => o.status !== "CANCELLED")
      .reduce((s, o) => s + o.totalAmount, 0);
    const totalRevenue = orders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((s, o) => s + o.totalAmount, 0);

    const reservationsToday = reservationsSnap.docs.filter(
      (d) => String(d.data().date ?? "").slice(0, 10) === todayStr
    ).length;

    const stats: DashboardStats = {
      totalOrders: orders.length,
      todayRevenue,
      totalRevenue,
      todayOrders: todayOrdersList.length,
      pendingOrders: orders.filter((o) => o.status === "PENDING").length,
      preparingOrders: orders.filter((o) => o.status === "PREPARING").length,
      deliveredToday: todayOrdersList.filter((o) => o.status === "DELIVERED").length,
      totalCustomers: usersSnap.size,
      reservationsToday,
    };

    return {
      success: true,
      data: {
        stats,
        recentOrders: orders.slice(0, 6),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load dashboard stats.") };
  }
}

function buildRevenueSeries(orders: Order[], days: number): RevenuePoint[] {
  const map = new Map<string, { revenue: number; orders: number }>();
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { revenue: 0, orders: 0 });
  }
  orders.forEach((o) => {
    if (o.status === "CANCELLED") return;
    const key = o.createdAt.slice(0, 10);
    const bucket = map.get(key);
    if (bucket) {
      bucket.revenue += o.totalAmount;
      bucket.orders += 1;
    }
  });
  return Array.from(map.entries()).map(([date, val]) => ({
    date,
    revenue: val.revenue,
    orders: val.orders,
  }));
}

export async function adminFetchRevenueChart(
  range: "7d" | "30d" = "7d"
): Promise<ApiResponse<RevenuePoint[]>> {
  try {
    const orders = await getAllOrdersSorted();
    return { success: true, data: buildRevenueSeries(orders, range === "30d" ? 30 : 7) };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load revenue chart.") };
  }
}

export async function adminFetchTopSellingItems(
  limitCount = 5
): Promise<ApiResponse<TopSellingItem[]>> {
  try {
    const orders = await getAllOrdersSorted();
    const counts = new Map<string, TopSellingItem>();
    orders.forEach((o) => {
      if (o.status === "CANCELLED") return;
      o.items.forEach((it) => {
        const id = it.menuItem?.id || it.menuItem?.name || it.id;
        const name = it.menuItem?.name || "Menu Item";
        const image = it.menuItem?.images?.[0]?.url;
        const prev = counts.get(id) ?? { id, name, unitsSold: 0, revenue: 0, image };
        prev.unitsSold += Number(it.quantity ?? 1);
        prev.revenue += Number(it.totalPrice ?? 0);
        if (!prev.image && image) prev.image = image;
        counts.set(id, prev);
      });
    });

    const sorted = Array.from(counts.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, limitCount);
    return { success: true, data: sorted };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load top items.") };
  }
}

export async function adminFetchAnalytics(
  range: "7d" | "30d" = "7d"
): Promise<ApiResponse<AnalyticsPayload>> {
  try {
    const orders = await getAllOrdersSorted();
    const days = range === "30d" ? 30 : 7;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const windowOrders = orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);

    const nonCancelled = windowOrders.filter((o) => o.status !== "CANCELLED");
    const totalRevenue = nonCancelled.reduce((s, o) => s + o.totalAmount, 0);
    const totalOrders = windowOrders.length;
    const avgOrderValue = nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0;
    const deliveredCount = windowOrders.filter((o) => o.status === "DELIVERED").length;
    const completionRate = totalOrders > 0 ? Math.round((deliveredCount / totalOrders) * 100) : 0;

    const statusCounts = new Map<string, number>();
    const paymentCounts = new Map<string, { count: number; revenue: number }>();
    const typeCounts = new Map<string, number>();

    windowOrders.forEach((o) => {
      statusCounts.set(o.status, (statusCounts.get(o.status) ?? 0) + 1);
      const method = o.paymentMethod || "cod";
      const pEntry = paymentCounts.get(method) ?? { count: 0, revenue: 0 };
      pEntry.count += 1;
      if (o.status !== "CANCELLED") pEntry.revenue += o.totalAmount;
      paymentCounts.set(method, pEntry);
      const t = o.type || "DELIVERY";
      typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
    });

    return {
      success: true,
      data: {
        range,
        summary: {
          totalRevenue,
          totalOrders,
          avgOrderValue,
          completionRate,
        },
        revenueSeries: buildRevenueSeries(windowOrders, days),
        statusBreakdown: Array.from(statusCounts.entries()).map(([status, count]) => ({
          status,
          count,
        })),
        paymentBreakdown: Array.from(paymentCounts.entries()).map(([method, val]) => ({
          method,
          count: val.count,
          revenue: val.revenue,
        })),
        typeBreakdown: Array.from(typeCounts.entries()).map(([type, count]) => ({
          type,
          count,
        })),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load analytics.") };
  }
}

// ─── Orders ────────────────────────────────────────────────────────────────────

export async function adminFetchOrders(
  q: OrdersQuery = {}
): Promise<ApiResponse<PaginatedResult<Order>>> {
  try {
    let orders = await getAllOrdersSorted();
    if (q.status) {
      orders = orders.filter((o) => o.status === q.status);
    }
    if (q.search?.trim()) {
      const term = q.search.trim().toLowerCase();
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(term) ||
          (o.guestName ?? "").toLowerCase().includes(term) ||
          (o.user?.name ?? "").toLowerCase().includes(term) ||
          (o.guestPhone ?? "").toLowerCase().includes(term)
      );
    }

    const page = q.page ?? 1;
    const limit = q.pageSize ?? 20;
    const total = orders.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = orders.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { items, page, limit, total, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to fetch orders.") };
  }
}

export async function adminFetchOrder(id: string): Promise<ApiResponse<Order>> {
  try {
    const snap = await getDoc(doc(db, "orders", id));
    if (!snap.exists()) return { success: false, message: "Order not found." };
    return { success: true, data: mapOrderDoc(snap.id, snap.data() as Record<string, unknown>) };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to fetch order.") };
  }
}

export async function adminUpdateOrderStatus(
  id: string,
  status: string
): Promise<ApiResponse<Order>> {
  try {
    const orderRef = doc(db, "orders", id);
    const trackingRef = doc(db, "orderTrackings", id);
    const snap = await getDoc(orderRef);
    if (!snap.exists()) return { success: false, message: "Order not found." };

    const data = snap.data();
    const timeline = Array.isArray(data.timeline) ? [...(data.timeline as OrderTimelineEntry[])] : [];
    timeline.push({
      status,
      createdAt: new Date().toISOString(),
      note: `Status updated to ${status.replace(/_/g, " ")}`,
    });

    const batch = writeBatch(db);
    batch.update(orderRef, {
      status,
      timeline,
      updatedAt: serverTimestamp(),
    });
    const trackingSnap = await getDoc(trackingRef);
    if (trackingSnap.exists()) {
      batch.update(trackingRef, {
        status,
        timeline,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const updatedSnap = await getDoc(orderRef);
    return {
      success: true,
      data: mapOrderDoc(updatedSnap.id, (updatedSnap.data() ?? {}) as Record<string, unknown>),
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update order status.") };
  }
}

export async function adminUpdateOrderPaymentStatus(
  id: string,
  paymentStatus: string
): Promise<ApiResponse<Order>> {
  try {
    const orderRef = doc(db, "orders", id);
    const trackingRef = doc(db, "orderTrackings", id);
    const batch = writeBatch(db);
    batch.update(orderRef, {
      paymentStatus,
      paidAt: paymentStatus === "PAID" ? new Date().toISOString() : null,
      updatedAt: serverTimestamp(),
    });
    const trackingSnap = await getDoc(trackingRef);
    if (trackingSnap.exists()) {
      batch.update(trackingRef, {
        paymentStatus,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    const updatedSnap = await getDoc(orderRef);
    return {
      success: true,
      data: mapOrderDoc(updatedSnap.id, (updatedSnap.data() ?? {}) as Record<string, unknown>),
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update payment status.") };
  }
}

// ─── Categories & Menu Items ───────────────────────────────────────────────────

export async function adminFetchCategories(
  includeInactive = false
): Promise<ApiResponse<MenuCategory[]>> {
  try {
    const [catSnap, itemSnap] = await Promise.all([
      getDocs(query(collection(db, "categories"), orderBy("sortOrder", "asc"))),
      getDocs(collection(db, "menuItems")),
    ]);

    const itemCounts = new Map<string, number>();
    itemSnap.docs.forEach((d) => {
      const catId = String(d.data().categoryId ?? "");
      itemCounts.set(catId, (itemCounts.get(catId) ?? 0) + 1);
    });

    const list: MenuCategory[] = [];
    catSnap.docs.forEach((d) => {
      const data = d.data();
      const isActive = data.isActive !== false;
      if (!includeInactive && !isActive) return;
      list.push({
        id: d.id,
        name: String(data.name ?? ""),
        slug: String(data.slug ?? d.id),
        description: data.description ? String(data.description) : "",
        imageUrl: data.imageUrl ? String(data.imageUrl) : "",
        sortOrder: Number(data.sortOrder ?? 0),
        isActive,
        _count: { menuItems: itemCounts.get(d.id) ?? 0 },
      });
    });

    return { success: true, data: list };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load categories.") };
  }
}

export async function adminCreateCategory(
  payload: CategoryPayload
): Promise<ApiResponse<MenuCategory>> {
  try {
    const slug = (payload.slug || payload.name)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "");
    const id = slug || doc(collection(db, "categories")).id;
    await setDoc(doc(db, "categories", id), {
      name: payload.name.trim(),
      slug: id,
      description: payload.description?.trim() ?? "",
      imageUrl: "",
      sortOrder: Number(payload.sortOrder ?? 0),
      isActive: payload.isActive ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      success: true,
      data: {
        id,
        name: payload.name.trim(),
        slug: id,
        description: payload.description?.trim() ?? "",
        sortOrder: Number(payload.sortOrder ?? 0),
        isActive: payload.isActive ?? true,
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to create category.") };
  }
}

export async function adminUpdateCategory(
  id: string,
  payload: Partial<CategoryPayload>
): Promise<ApiResponse<MenuCategory>> {
  try {
    const ref = doc(db, "categories", id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { success: false, message: "Category not found." };
    const existing = snap.data();
    const updated = {
      name: payload.name !== undefined ? payload.name.trim() : String(existing.name ?? ""),
      slug: payload.slug !== undefined ? payload.slug.trim() : String(existing.slug ?? id),
      description:
        payload.description !== undefined
          ? payload.description.trim()
          : String(existing.description ?? ""),
      imageUrl: String(existing.imageUrl ?? ""),
      sortOrder:
        payload.sortOrder !== undefined ? Number(payload.sortOrder) : Number(existing.sortOrder ?? 0),
      isActive:
        payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(existing.isActive ?? true),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(ref, updated);
    return {
      success: true,
      data: {
        id,
        name: updated.name,
        slug: updated.slug,
        description: updated.description,
        imageUrl: updated.imageUrl,
        sortOrder: updated.sortOrder,
        isActive: updated.isActive,
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update category.") };
  }
}

export async function adminDeleteCategory(id: string): Promise<ApiResponse<{ id: string }>> {
  try {
    await deleteDoc(doc(db, "categories", id));
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to delete category.") };
  }
}

function mapMenuItemDoc(id: string, d: Record<string, unknown>): MenuItem {
  const categorySlug = String(d.categorySlug ?? d.categoryId ?? "");
  const categoryName = String(d.categoryName ?? categorySlug);
  const rawSizes = Array.isArray(d.sizes) ? (d.sizes as Record<string, unknown>[]) : [];
  const rawAddons = Array.isArray(d.addons) ? (d.addons as Record<string, unknown>[]) : [];
  const rawImages = Array.isArray(d.images) ? (d.images as Record<string, unknown>[]) : [];
  const rawIngredients = Array.isArray(d.ingredients) ? d.ingredients : [];

  return {
    id,
    name: String(d.name ?? ""),
    slug: String(d.slug ?? id),
    description: d.description ? String(d.description) : "",
    basePrice: Number(d.basePrice ?? 0),
    isAvailable: d.isAvailable !== false,
    isFeatured: Boolean(d.isFeatured),
    sortOrder: Number(d.sortOrder ?? 0),
    categoryId: String(d.categoryId ?? categorySlug),
    category: {
      id: String(d.categoryId ?? categorySlug),
      name: categoryName,
      slug: categorySlug,
      sortOrder: 0,
      isActive: true,
    },
    images: rawImages.map((img, idx) => ({
      id: String(img.id ?? `${id}-img-${idx}`),
      url: String(img.url ?? ""),
      altText: img.altText ? String(img.altText) : null,
      isPrimary: Boolean(img.isPrimary),
    })),
    sizes: rawSizes.map((s, idx) => ({
      id: String(s.id ?? `${id}-size-${idx}`),
      label: String(s.label ?? ""),
      priceAddon: Number(s.priceAddon ?? 0),
      serves: s.serves ? String(s.serves) : null,
      isDefault: Boolean(s.isDefault),
    })),
    addons: rawAddons.map((a, idx) => ({
      id: String(a.id ?? `${id}-addon-${idx}`),
      label: String(a.label ?? ""),
      price: Number(a.price ?? 0),
      basePrice: Number(a.price ?? 0),
      priceAddon: Number(a.price ?? 0),
    })),
    ingredients: rawIngredients.map((ing) =>
      typeof ing === "string"
        ? { name: ing }
        : { name: String((ing as { name?: string }).name ?? "") }
    ),
    tag: d.tag ? String(d.tag) : null,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

export async function adminFetchMenuItems(q: {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  featured?: boolean;
} = {}): Promise<ApiResponse<PaginatedResult<MenuItem>>> {
  try {
    const snap = await getDocs(query(collection(db, "menuItems"), orderBy("sortOrder", "asc")));
    let list = snap.docs.map((d) => mapMenuItemDoc(d.id, d.data() as Record<string, unknown>));

    if (q.category) {
      list = list.filter(
        (m) => m.category.slug === q.category || m.categoryId === q.category
      );
    }
    if (q.featured) {
      list = list.filter((m) => m.isFeatured);
    }
    if (q.search?.trim()) {
      const term = q.search.trim().toLowerCase();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(term) ||
          (m.description ?? "").toLowerCase().includes(term)
      );
    }

    const page = q.page ?? 1;
    const limit = q.limit ?? 15;
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = list.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { items, page, limit, total, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load menu items.") };
  }
}

export async function adminFetchMenuItem(id: string): Promise<ApiResponse<MenuItem>> {
  try {
    const snap = await getDoc(doc(db, "menuItems", id));
    if (!snap.exists()) return { success: false, message: "Menu item not found." };
    return { success: true, data: mapMenuItemDoc(snap.id, snap.data() as Record<string, unknown>) };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load menu item.") };
  }
}

export async function adminCreateMenuItem(
  payload: MenuItemPayload
): Promise<ApiResponse<MenuItem>> {
  try {
    const catSnap = await getDoc(doc(db, "categories", payload.categoryId));
    const catData = catSnap.exists() ? catSnap.data() : null;
    const categorySlug = String(catData?.slug ?? payload.categoryId);
    const categoryName = String(catData?.name ?? payload.categoryId);

    const ref = doc(collection(db, "menuItems"));
    const slug = (payload.slug || payload.name)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-_]/g, "");

    const docPayload = {
      name: payload.name.trim(),
      slug: slug || ref.id,
      description: payload.description?.trim() ?? "",
      categoryId: payload.categoryId,
      categorySlug,
      categoryName,
      basePrice: Number(payload.basePrice),
      tag: payload.tag?.trim() ?? "",
      sortOrder: Number(payload.sortOrder ?? 0),
      isAvailable: payload.isAvailable ?? true,
      isFeatured: payload.isFeatured ?? false,
      images: [],
      sizes: (payload.sizes ?? []).map((s, idx) => ({
        id: `${ref.id}-size-${idx}`,
        label: s.label,
        priceAddon: Number(s.priceAddon ?? 0),
        serves: s.serves ?? "",
        isDefault: Boolean(s.isDefault),
      })),
      addons: (payload.addons ?? []).map((a, idx) => ({
        id: `${ref.id}-addon-${idx}`,
        label: a.label,
        price: Number(a.price ?? 0),
      })),
      ingredients: (payload.ingredients ?? []).filter(Boolean).map((name) => ({ name })),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, docPayload);
    const createdSnap = await getDoc(ref);
    return {
      success: true,
      data: mapMenuItemDoc(createdSnap.id, (createdSnap.data() ?? {}) as Record<string, unknown>),
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to create menu item.") };
  }
}

export async function adminUpdateMenuItem(
  id: string,
  payload: Partial<MenuItemPayload>
): Promise<ApiResponse<MenuItem>> {
  try {
    const ref = doc(db, "menuItems", id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { success: false, message: "Menu item not found." };
    const existing = snap.data();

    const nextCategoryId = payload.categoryId ?? String(existing.categoryId ?? "");
    let categorySlug = String(existing.categorySlug ?? nextCategoryId);
    let categoryName = String(existing.categoryName ?? nextCategoryId);
    if (payload.categoryId && payload.categoryId !== existing.categoryId) {
      const catSnap = await getDoc(doc(db, "categories", nextCategoryId));
      if (catSnap.exists()) {
        categorySlug = String(catSnap.data().slug ?? nextCategoryId);
        categoryName = String(catSnap.data().name ?? nextCategoryId);
      }
    }

    const updatedPayload = {
      name: payload.name !== undefined ? payload.name.trim() : String(existing.name ?? ""),
      slug: payload.slug !== undefined ? payload.slug.trim() : String(existing.slug ?? id),
      description:
        payload.description !== undefined
          ? payload.description.trim()
          : String(existing.description ?? ""),
      categoryId: nextCategoryId,
      categorySlug,
      categoryName,
      basePrice:
        payload.basePrice !== undefined ? Number(payload.basePrice) : Number(existing.basePrice ?? 0),
      tag: payload.tag !== undefined ? payload.tag.trim() : String(existing.tag ?? ""),
      sortOrder:
        payload.sortOrder !== undefined ? Number(payload.sortOrder) : Number(existing.sortOrder ?? 0),
      isAvailable:
        payload.isAvailable !== undefined
          ? Boolean(payload.isAvailable)
          : Boolean(existing.isAvailable ?? true),
      isFeatured:
        payload.isFeatured !== undefined
          ? Boolean(payload.isFeatured)
          : Boolean(existing.isFeatured ?? false),
      images: Array.isArray(existing.images) ? existing.images : [],
      sizes:
        payload.sizes !== undefined
          ? payload.sizes.map((s, idx) => ({
              id: `${id}-size-${idx}`,
              label: s.label,
              priceAddon: Number(s.priceAddon ?? 0),
              serves: s.serves ?? "",
              isDefault: Boolean(s.isDefault),
            }))
          : existing.sizes ?? [],
      addons:
        payload.addons !== undefined
          ? payload.addons.map((a, idx) => ({
              id: `${id}-addon-${idx}`,
              label: a.label,
              price: Number(a.price ?? 0),
            }))
          : existing.addons ?? [],
      ingredients:
        payload.ingredients !== undefined
          ? payload.ingredients.filter(Boolean).map((name) => ({ name }))
          : existing.ingredients ?? [],
      updatedAt: serverTimestamp(),
    };

    await updateDoc(ref, updatedPayload);
    const updatedSnap = await getDoc(ref);
    return {
      success: true,
      data: mapMenuItemDoc(updatedSnap.id, (updatedSnap.data() ?? {}) as Record<string, unknown>),
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update menu item.") };
  }
}

export async function adminDeleteMenuItem(id: string): Promise<ApiResponse<{ id: string }>> {
  try {
    await deleteDoc(doc(db, "menuItems", id));
    return { success: true, data: { id } };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to delete menu item.") };
  }
}

async function compressFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not available"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export async function adminUploadMenuItemImage(
  itemId: string,
  file: File,
  isPrimary = false
): Promise<{ success: boolean; data?: MenuItemImage; message?: string }> {
  try {
    const ref = doc(db, "menuItems", itemId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { success: false, message: "Menu item not found." };
    const existing = snap.data();
    const dataUrl = await compressFileToDataUrl(file);

    const existingImages = Array.isArray(existing.images)
      ? (existing.images as MenuItemImage[])
      : [];

    const newImage: MenuItemImage = {
      id: `${itemId}-img-${Date.now()}`,
      url: dataUrl,
      altText: String(existing.name ?? "Menu item"),
      isPrimary: isPrimary || existingImages.length === 0,
    };

    const nextImages = isPrimary
      ? [...existingImages.map((img) => ({ ...img, isPrimary: false })), newImage]
      : [...existingImages, newImage];

    await updateDoc(ref, {
      images: nextImages.slice(0, 10),
      updatedAt: serverTimestamp(),
    });

    return { success: true, data: newImage };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Image upload failed.") };
  }
}

// ─── Coupons ───────────────────────────────────────────────────────────────────

export async function adminFetchCoupons(): Promise<ApiResponse<CouponItem[]>> {
  try {
    const snap = await getDocs(collection(db, "coupons"));
    const items: CouponItem[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code ?? d.id),
          type: data.type === "FLAT" ? ("FLAT" as const) : ("PERCENTAGE" as const),
          value: Number(data.value ?? 0),
          minOrderAmount: Number(data.minOrderAmount ?? 0),
          maxUses: data.maxUses !== null && data.maxUses !== undefined ? Number(data.maxUses) : null,
          usedCount: Number(data.usedCount ?? 0),
          isActive: Boolean(data.isActive),
          expiresAt: data.expiresAt ? String(data.expiresAt) : null,
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { success: true, data: items };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load coupons.") };
  }
}

export async function adminCreateCoupon(payload: CouponPayload): Promise<ApiResponse<CouponItem>> {
  try {
    const code = payload.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
      return { success: false, message: "Code must be 2–40 letters, numbers, dashes, or underscores." };
    }
    await setDoc(doc(db, "coupons", code), {
      code,
      type: payload.type,
      value: Number(payload.value),
      minOrderAmount: Number(payload.minOrderAmount ?? 0),
      maxUses: payload.maxUses ? Number(payload.maxUses) : null,
      usedCount: 0,
      isActive: Boolean(payload.isActive),
      expiresAt: payload.expiresAt ?? null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      success: true,
      data: {
        id: code,
        code,
        type: payload.type,
        value: Number(payload.value),
        minOrderAmount: Number(payload.minOrderAmount ?? 0),
        maxUses: payload.maxUses ?? null,
        usedCount: 0,
        isActive: Boolean(payload.isActive),
        expiresAt: payload.expiresAt ?? null,
        createdAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to create coupon.") };
  }
}

export async function adminUpdateCoupon(
  id: string,
  payload: Partial<CouponPayload>
): Promise<ApiResponse<CouponItem>> {
  try {
    const ref = doc(db, "coupons", id);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { success: false, message: "Coupon not found." };
    const existing = snap.data();

    const next = {
      code: id,
      type: (payload.type ?? existing.type ?? "PERCENTAGE") as "PERCENTAGE" | "FLAT",
      value: payload.value !== undefined ? Number(payload.value) : Number(existing.value ?? 0),
      minOrderAmount:
        payload.minOrderAmount !== undefined
          ? Number(payload.minOrderAmount)
          : Number(existing.minOrderAmount ?? 0),
      maxUses:
        payload.maxUses !== undefined
          ? payload.maxUses
          : existing.maxUses ?? null,
      usedCount: Number(existing.usedCount ?? 0),
      isActive:
        payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(existing.isActive),
      expiresAt:
        payload.expiresAt !== undefined
          ? payload.expiresAt
          : existing.expiresAt ?? null,
      updatedAt: serverTimestamp(),
    };

    await updateDoc(ref, next);
    return {
      success: true,
      data: {
        id,
        ...next,
        createdAt: toIsoString(existing.createdAt),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update coupon.") };
  }
}

export async function adminDeleteCoupon(id: string): Promise<ApiResponse<null>> {
  try {
    await deleteDoc(doc(db, "coupons", id));
    return { success: true, data: null };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to delete coupon.") };
  }
}

// ─── Reservations ──────────────────────────────────────────────────────────────

export async function adminFetchReservations(
  q: ReservationsQuery = {}
): Promise<ApiResponse<PaginatedResult<Reservation>>> {
  try {
    const snap = await getDocs(collection(db, "reservations"));
    let list: Reservation[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ""),
          phone: String(data.phone ?? ""),
          email: data.email ? String(data.email) : null,
          partySize: Number(data.partySize ?? 2),
          date: String(data.date ?? ""),
          time: String(data.time ?? ""),
          status: String(data.status ?? "PENDING"),
          note: data.note ? String(data.note) : null,
          notes: data.note ? String(data.note) : null,
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (q.status) list = list.filter((r) => r.status === q.status);
    if (q.date) list = list.filter((r) => r.date.slice(0, 10) === q.date);
    if (q.search?.trim()) {
      const term = q.search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(term) ||
          r.phone.toLowerCase().includes(term) ||
          (r.email ?? "").toLowerCase().includes(term)
      );
    }

    const page = q.page ?? 1;
    const limit = q.pageSize ?? 20;
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = list.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { items, page, limit, total, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load reservations.") };
  }
}

export async function adminUpdateReservationStatus(
  id: string,
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED"
): Promise<ApiResponse<Reservation>> {
  try {
    const ref = doc(db, "reservations", id);
    await updateDoc(ref, { status, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    const data = snap.data() ?? {};
    return {
      success: true,
      data: {
        id: snap.id,
        name: String(data.name ?? ""),
        phone: String(data.phone ?? ""),
        email: data.email ? String(data.email) : null,
        partySize: Number(data.partySize ?? 2),
        date: String(data.date ?? ""),
        time: String(data.time ?? ""),
        status: String(data.status ?? status),
        note: data.note ? String(data.note) : null,
        createdAt: toIsoString(data.createdAt),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update reservation.") };
  }
}

// ─── Reviews ───────────────────────────────────────────────────────────────────

export async function adminFetchReviews(q: {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
} = {}): Promise<ApiResponse<PaginatedResult<AdminReview>>> {
  try {
    const snap = await getDocs(collection(db, "reviews"));
    let list: AdminReview[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          rating: Number(data.rating ?? 5),
          comment: data.comment ? String(data.comment) : null,
          isApproved: Boolean(data.isApproved),
          createdAt: toIsoString(data.createdAt),
          user: {
            id: String(data.userId ?? ""),
            name: String(data.userName ?? "Customer"),
            email: String(data.userEmail ?? ""),
          },
          menuItem: {
            id: String(data.menuItemId ?? ""),
            name: String(data.menuItemName ?? "Item"),
            slug: String(data.menuItemSlug ?? ""),
          },
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (q.status === "pending") list = list.filter((r) => !r.isApproved);
    if (q.status === "approved") list = list.filter((r) => r.isApproved);
    if (q.search?.trim()) {
      const term = q.search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          r.user.name.toLowerCase().includes(term) ||
          r.menuItem.name.toLowerCase().includes(term) ||
          (r.comment ?? "").toLowerCase().includes(term)
      );
    }

    const page = q.page ?? 1;
    const limit = q.pageSize ?? 20;
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = list.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { items, page, limit, total, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load reviews.") };
  }
}

export async function adminUpdateReviewApproval(
  id: string,
  isApproved: boolean
): Promise<ApiResponse<AdminReview>> {
  try {
    const ref = doc(db, "reviews", id);
    await updateDoc(ref, { isApproved, updatedAt: serverTimestamp() });
    const snap = await getDoc(ref);
    const data = snap.data() ?? {};
    return {
      success: true,
      data: {
        id: snap.id,
        rating: Number(data.rating ?? 5),
        comment: data.comment ? String(data.comment) : null,
        isApproved: Boolean(data.isApproved),
        createdAt: toIsoString(data.createdAt),
        user: {
          id: String(data.userId ?? ""),
          name: String(data.userName ?? "Customer"),
          email: String(data.userEmail ?? ""),
        },
        menuItem: {
          id: String(data.menuItemId ?? ""),
          name: String(data.menuItemName ?? "Item"),
          slug: String(data.menuItemSlug ?? ""),
        },
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update review.") };
  }
}

export async function adminDeleteReview(id: string): Promise<ApiResponse<null>> {
  try {
    await deleteDoc(doc(db, "reviews", id));
    return { success: true, data: null };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to delete review.") };
  }
}

// ─── Customers ─────────────────────────────────────────────────────────────────

export async function adminFetchCustomers(q: {
  page?: number;
  pageSize?: number;
  search?: string;
} = {}): Promise<ApiResponse<PaginatedResult<Customer>>> {
  try {
    const [usersSnap, ordersSnap] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "orders")),
    ]);

    const orderStatsByUser = new Map<string, { count: number; spent: number; lastAt: string | null }>();
    const guestMap = new Map<string, Customer>();

    ordersSnap.docs.forEach((d) => {
      const data = d.data();
      const rawNote = typeof data.note === "string" ? data.note : "";
      const isPosOrder = data.source === "POS" || LEGACY_POS_META_RE.test(rawNote);
      const uid = isPosOrder ? null : data.userId ? String(data.userId) : null;
      const createdAt = toIsoString(data.createdAt);
      const amount = data.status === "CANCELLED" ? 0 : Number(data.totalAmount ?? 0);

      if (uid) {
        const entry = orderStatsByUser.get(uid) ?? { count: 0, spent: 0, lastAt: null };
        entry.count += 1;
        entry.spent += amount;
        if (!entry.lastAt || new Date(createdAt) > new Date(entry.lastAt)) {
          entry.lastAt = createdAt;
        }
        orderStatsByUser.set(uid, entry);
      } else {
        const rawPhone = String(data.guestPhone ?? "").trim();
        const phone = rawPhone === "N/A" ? "" : rawPhone;
        const guestKey = `guest:${phone || d.id}`;
        const existing = guestMap.get(guestKey) ?? {
          id: guestKey,
          name: String(data.guestName ?? "Guest"),
          email: null,
          phone: phone || null,
          isGuest: true,
          totalOrders: 0,
          totalSpent: 0,
          lastOrderAt: null,
          createdAt,
        };
        existing.totalOrders += 1;
        existing.totalSpent += amount;
        if (!existing.lastOrderAt || new Date(createdAt) > new Date(existing.lastOrderAt)) {
          existing.lastOrderAt = createdAt;
        }
        guestMap.set(guestKey, existing);
      }
    });

    const registered: Customer[] = usersSnap.docs.map((d) => {
      const data = d.data();
      const stats = orderStatsByUser.get(d.id);
      return {
        id: d.id,
        name: String(data.name ?? "Customer"),
        email: data.email ? String(data.email) : null,
        phone: data.phone ? String(data.phone) : null,
        role: String(data.role ?? "CUSTOMER"),
        isActive: data.isActive !== false,
        isGuest: false,
        totalOrders: stats?.count ?? Number(data.totalOrders ?? 0),
        totalSpent: stats?.spent ?? Number(data.totalSpent ?? 0),
        lastOrderAt: stats?.lastAt ?? (data.lastOrderAt ? String(data.lastOrderAt) : null),
        createdAt: toIsoString(data.createdAt),
      };
    });

    let allCustomers = [...registered, ...Array.from(guestMap.values())].sort(
      (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
    );

    if (q.search?.trim()) {
      const term = q.search.trim().toLowerCase();
      allCustomers = allCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          (c.email ?? "").toLowerCase().includes(term) ||
          (c.phone ?? "").toLowerCase().includes(term)
      );
    }

    const page = q.page ?? 1;
    const limit = q.pageSize ?? 20;
    const total = allCustomers.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const items = allCustomers.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { items, page, limit, total, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load customers.") };
  }
}

export async function adminFetchCustomerOrders(
  customerId: string
): Promise<ApiResponse<Order[]>> {
  try {
    if (customerId.startsWith("guest:")) {
      const phone = customerId.replace(/^guest:/, "");
      const snap = await getDocs(
        query(collection(db, "orders"), where("guestPhone", "==", phone))
      );
      const list = snap.docs
        .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return { success: true, data: list };
    }
    const snap = await getDocs(
      query(collection(db, "orders"), where("userId", "==", customerId))
    );
    const list = snap.docs
      .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
      .filter((o) => o.source !== "POS")
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return { success: true, data: list };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load customer orders.") };
  }
}

export async function adminUpdateCustomerUser(
  userId: string,
  payload: { isActive?: boolean; role?: "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "CUSTOMER" }
): Promise<ApiResponse<{ id: string; name: string; email: string; role: string; isActive: boolean }>> {
  try {
    const ref = doc(db, "users", userId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return { success: false, message: "User not found." };
    const existing = snap.data();

    await updateDoc(ref, {
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      ...(payload.role !== undefined ? { role: payload.role } : {}),
      updatedAt: serverTimestamp(),
    });

    if (payload.role && ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(payload.role)) {
      await setDoc(doc(db, "admins", userId), {
        uid: userId,
        email: String(existing.email ?? ""),
        role: payload.role,
        createdAt: serverTimestamp(),
      });
    }

    return {
      success: true,
      data: {
        id: userId,
        name: String(existing.name ?? ""),
        email: String(existing.email ?? ""),
        role: payload.role ?? String(existing.role ?? "CUSTOMER"),
        isActive: payload.isActive ?? Boolean(existing.isActive ?? true),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update user.") };
  }
}

// ─── Contact Messages ──────────────────────────────────────────────────────────

export async function adminFetchContactMessages(page = 1): Promise<
  ApiResponse<{
    messages: ContactMessageItem[];
    total: number;
    page: number;
    totalPages: number;
  }>
> {
  try {
    const snap = await getDocs(collection(db, "contactMessages"));
    const all: ContactMessageItem[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ""),
          email: String(data.email ?? ""),
          phone: data.phone ? String(data.phone) : null,
          subject: String(data.subject ?? ""),
          message: String(data.message ?? ""),
          isRead: Boolean(data.isRead),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const limit = 20;
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const messages = all.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: { messages, total, page, totalPages },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load messages.") };
  }
}

export async function adminMarkContactRead(
  id: string
): Promise<ApiResponse<ContactMessageItem>> {
  try {
    const ref = doc(db, "contactMessages", id);
    await updateDoc(ref, { isRead: true });
    const snap = await getDoc(ref);
    const data = snap.data() ?? {};
    return {
      success: true,
      data: {
        id: snap.id,
        name: String(data.name ?? ""),
        email: String(data.email ?? ""),
        phone: data.phone ? String(data.phone) : null,
        subject: String(data.subject ?? ""),
        message: String(data.message ?? ""),
        isRead: true,
        createdAt: toIsoString(data.createdAt),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to update message.") };
  }
}

// ─── Store Settings ────────────────────────────────────────────────────────────

export async function adminFetchStoreSettings(): Promise<ApiResponse<StoreSettings>> {
  try {
    const snap = await getDoc(doc(db, "settings", "default"));
    const d = snap.exists() ? snap.data() : DEFAULT_STORE_SETTINGS;
    return {
      success: true,
      data: {
        id: "default",
        restaurantName: String(d.restaurantName ?? DEFAULT_STORE_SETTINGS.restaurantName),
        tagline: String(d.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
        phone: String(d.phone ?? DEFAULT_STORE_SETTINGS.phone),
        secondaryPhone: String(d.secondaryPhone ?? DEFAULT_STORE_SETTINGS.secondaryPhone),
        email: String(d.email ?? DEFAULT_STORE_SETTINGS.email),
        address: String(d.address ?? DEFAULT_STORE_SETTINGS.address),
        deliveryFee: Number(d.deliveryFee ?? 0),
        freeDeliveryThreshold: Number(d.freeDeliveryThreshold ?? 500),
        taxRate: Number(d.taxRate ?? 0),
        openingHours: String(d.openingHours ?? DEFAULT_STORE_SETTINGS.openingHours),
        announcementBanner: String(d.announcementBanner ?? DEFAULT_STORE_SETTINGS.announcementBanner),
        acceptingOrders: Boolean(d.acceptingOrders ?? true),
        acceptingReservations: Boolean(d.acceptingReservations ?? true),
      },
    };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to load settings.") };
  }
}

export async function adminUpdateStoreSettings(
  payload: Partial<StoreSettings>
): Promise<ApiResponse<StoreSettings>> {
  try {
    const ref = doc(db, "settings", "default");
    const current = await adminFetchStoreSettings();
    const base = current.success ? current.data : { id: "default", ...DEFAULT_STORE_SETTINGS };
    const merged: StoreSettings = {
      id: "default",
      restaurantName: payload.restaurantName ?? base.restaurantName,
      tagline: payload.tagline ?? base.tagline,
      phone: payload.phone ?? base.phone,
      secondaryPhone: payload.secondaryPhone ?? base.secondaryPhone,
      email: payload.email ?? base.email,
      address: payload.address ?? base.address,
      deliveryFee: payload.deliveryFee !== undefined ? Number(payload.deliveryFee) : base.deliveryFee,
      freeDeliveryThreshold:
        payload.freeDeliveryThreshold !== undefined
          ? Number(payload.freeDeliveryThreshold)
          : base.freeDeliveryThreshold,
      taxRate: payload.taxRate !== undefined ? Number(payload.taxRate) : base.taxRate,
      openingHours: payload.openingHours ?? base.openingHours,
      announcementBanner: payload.announcementBanner ?? base.announcementBanner,
      acceptingOrders:
        payload.acceptingOrders !== undefined ? Boolean(payload.acceptingOrders) : base.acceptingOrders,
      acceptingReservations:
        payload.acceptingReservations !== undefined
          ? Boolean(payload.acceptingReservations)
          : base.acceptingReservations,
    };

    const { id: _ignored, ...docBody } = merged;
    void _ignored;
    await setDoc(ref, {
      ...docBody,
      updatedAt: serverTimestamp(),
    });
    return { success: true, data: merged };
  } catch (err) {
    return { success: false, message: getReadableFirebaseError(err, "Failed to save settings.") };
  }
}

// ─── POS Bill Generator ────────────────────────────────────────────────────────

export interface CreatePosOrderPayload {
  type: "DINE_IN" | "PICKUP" | "DELIVERY";
  status: "PENDING" | "CONFIRMED" | "PREPARING" | "ON_THE_WAY" | "DELIVERED";
  paymentMethod: "cash" | "card" | "jazzcash" | "easypaisa" | "cod";
  paymentStatus: "PAID" | "UNPAID";
  tableNumber?: string | null;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  note?: string | null;
  items: {
    menuItemId: string;
    name: string;
    imageUrl?: string | null;
    size?: { id: string; label: string } | null;
    addons?: { id: string; label: string; price: number }[];
    quantity: number;
    unitPrice: number;
  }[];
  discountAmount: number;
  coupon?: {
    id: string;
    code: string;
    type: string;
    value: number;
  } | null;
  deliveryFee: number;
  taxAmount: number;
  cashTendered?: number | null;
  cashierEmail?: string | null;
}

function generatePosOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i += 1) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PT${y}${m}${d}${rand}`;
}

export async function adminCreatePosOrder(
  payload: CreatePosOrderPayload
): Promise<ApiResponse<Order>> {
  try {
    if (!payload.items || payload.items.length === 0) {
      return { success: false, message: "Add at least one item to generate a bill." };
    }
    if (payload.items.length > 50) {
      return { success: false, message: "A single bill cannot exceed 50 line items." };
    }

    const mappedItems = payload.items.map((item, idx) => {
      const qty = Math.max(1, Math.min(999, Math.round(Number(item.quantity) || 1)));
      const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
      return {
        id: `pos-${idx + 1}-${Date.now()}`,
        menuItem: {
          id: item.menuItemId,
          name: item.name.slice(0, 120),
          images: item.imageUrl
            ? [{ id: "img-0", url: item.imageUrl, isPrimary: true }]
            : [],
        },
        size: item.size ? { id: item.size.id, label: item.size.label } : null,
        addons: (item.addons ?? []).map((a) => ({
          id: a.id,
          label: a.label,
          price: Math.max(0, Number(a.price) || 0),
        })),
        quantity: qty,
        unitPrice,
        totalPrice: Math.round(unitPrice * qty),
      };
    });

    const subtotal = mappedItems.reduce((sum, i) => sum + i.totalPrice, 0);
    const discountAmount = Math.max(
      0,
      Math.min(subtotal, Math.round(Number(payload.discountAmount) || 0))
    );
    const deliveryFee =
      payload.type === "DELIVERY" ? Math.max(0, Math.round(Number(payload.deliveryFee) || 0)) : 0;
    const taxAmount = Math.max(0, Math.round(Number(payload.taxAmount) || 0));
    const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee + taxAmount);

    const cashTendered =
      payload.cashTendered != null && Number.isFinite(payload.cashTendered) && payload.cashTendered > 0
        ? Math.round(payload.cashTendered)
        : null;
    const changeDue =
      cashTendered != null ? Math.max(0, cashTendered - totalAmount) : null;

    const orderNumber = generatePosOrderNumber();
    const nowIso = new Date().toISOString();
    const guestName = (payload.customerName || "Walk-In Customer").trim().slice(0, 100);
    const guestPhone = (payload.customerPhone || "").trim().slice(0, 30);
    const tableNum =
      payload.type === "DINE_IN" && payload.tableNumber?.trim()
        ? payload.tableNumber.trim().slice(0, 20)
        : null;
    const guestAddress =
      payload.type === "DELIVERY"
        ? (payload.customerAddress || "Delivery (POS Order)").trim().slice(0, 400)
        : payload.type === "DINE_IN"
        ? tableNum
          ? `Dine-In · Table ${tableNum}`
          : "Dine-In Counter"
        : "Takeaway / Counter Pickup";
    const note = payload.note?.trim() ? payload.note.trim().slice(0, 500) : null;
    const estimatedTime =
      payload.status === "DELIVERED"
        ? "Completed at Counter"
        : payload.type === "DINE_IN"
        ? "15-20 mins"
        : payload.type === "PICKUP"
        ? "15-25 mins"
        : "35-45 mins";

    const timeline: OrderTimelineEntry[] = [
      {
        status: payload.status,
        createdAt: nowIso,
        note: `Created via POS (${payload.type.replace("_", " ")})`,
      },
    ];

    const orderDoc = {
      orderNumber,
      userId: null,
      type: payload.type,
      status: payload.status,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      subtotal,
      discountAmount,
      deliveryFee,
      taxAmount,
      totalAmount,
      estimatedTime,
      guestName,
      guestPhone,
      guestAddress,
      address:
        payload.type === "DELIVERY" && payload.customerAddress?.trim()
          ? { id: "pos-addr", label: "POS Delivery", street: guestAddress, city: "Sukkur" }
          : null,
      user: null,
      coupon: payload.coupon ?? null,
      note,
      items: mappedItems,
      timeline,
      source: "POS",
      tableNumber: tableNum,
      cashTendered,
      changeDue,
      cashierEmail: payload.cashierEmail ? payload.cashierEmail.slice(0, 254) : null,
      ...(payload.paymentStatus === "PAID" ? { paidAt: nowIso } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const trackingDoc = {
      orderNumber,
      status: payload.status,
      type: payload.type,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      subtotal,
      discountAmount,
      deliveryFee,
      taxAmount,
      totalAmount,
      estimatedTime,
      deliveryArea: guestAddress.slice(0, 120),
      items: mappedItems.map((i) => ({
        id: i.id,
        name: i.menuItem.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
        size: i.size?.label ?? null,
      })),
      timeline,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const orderRef = doc(db, "orders", orderNumber);
    const trackingRef = doc(db, "orderTrackings", orderNumber);

    try {
      const batch = writeBatch(db);
      batch.set(orderRef, orderDoc);
      batch.set(trackingRef, trackingDoc);
      await batch.commit();
    } catch (writeErr) {
      const code = getFirebaseErrorCode(writeErr);
      const raw = `${code} ${writeErr instanceof Error ? writeErr.message : String(writeErr)}`;
      const isPermDenied =
        raw.includes("permission-denied") || raw.includes("Missing or insufficient permissions");
      const currentUser = auth.currentUser;

      if (!isPermDenied || !currentUser || !currentUser.emailVerified) {
        throw writeErr;
      }

      // Live rules haven't been republished with POS extensions yet: persist using
      // the compatible 2-step flow (verified order create -> immediate admin update).
      const legacyType: "DELIVERY" | "PICKUP" =
        payload.type === "DELIVERY" ? "DELIVERY" : "PICKUP";
      const legacyPaymentMethod: "cod" | "jazzcash" | "easypaisa" =
        payload.paymentMethod === "jazzcash" || payload.paymentMethod === "easypaisa"
          ? payload.paymentMethod
          : "cod";
      const legacyNote = encodeLegacyPosNote({
        type: payload.type,
        paymentMethod: payload.paymentMethod,
        tableNumber: tableNum,
        cashTendered,
        changeDue,
        cashierEmail: orderDoc.cashierEmail,
        note,
      });

      const legacyOrderDoc = {
        orderNumber,
        userId: currentUser.uid,
        type: legacyType,
        status: "PENDING",
        paymentMethod: legacyPaymentMethod,
        paymentStatus: "UNPAID",
        subtotal,
        discountAmount,
        deliveryFee,
        taxAmount,
        totalAmount,
        estimatedTime,
        guestName,
        guestPhone: guestPhone || "N/A",
        guestAddress,
        address: orderDoc.address,
        user: null,
        coupon: payload.coupon ?? null,
        note: legacyNote,
        items: mappedItems,
        timeline,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const legacyTrackingDoc = {
        orderNumber,
        status: "PENDING",
        type: legacyType,
        paymentMethod: legacyPaymentMethod,
        paymentStatus: "UNPAID",
        subtotal,
        discountAmount,
        deliveryFee,
        taxAmount,
        totalAmount,
        estimatedTime,
        deliveryArea: guestAddress.slice(0, 120),
        items: trackingDoc.items,
        timeline,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const createBatch = writeBatch(db);
      createBatch.set(orderRef, legacyOrderDoc);
      createBatch.set(trackingRef, legacyTrackingDoc);
      await createBatch.commit();

      if (payload.status !== "PENDING" || payload.paymentStatus !== "UNPAID") {
        const updateBatch = writeBatch(db);
        updateBatch.update(orderRef, {
          status: payload.status,
          paymentStatus: payload.paymentStatus,
          ...(payload.paymentStatus === "PAID" ? { paidAt: nowIso } : {}),
          timeline,
          estimatedTime,
          updatedAt: serverTimestamp(),
        });
        updateBatch.update(trackingRef, {
          status: payload.status,
          paymentStatus: payload.paymentStatus,
          timeline,
          estimatedTime,
          updatedAt: serverTimestamp(),
        });
        await updateBatch.commit();
      }
    }

    if (payload.coupon?.id) {
      try {
        const couponRef = doc(db, "coupons", payload.coupon.id);
        const couponSnap = await getDoc(couponRef);
        if (couponSnap.exists()) {
          const cd = couponSnap.data();
          await updateDoc(couponRef, {
            usedCount: Number(cd.usedCount ?? 0) + 1,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal: order bill is already persisted
      }
    }

    const created: Order = {
      id: orderNumber,
      orderNumber,
      status: payload.status,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      subtotal,
      discountAmount,
      deliveryFee,
      taxAmount,
      totalAmount,
      estimatedTime,
      guestName,
      guestPhone: guestPhone || null,
      guestAddress,
      address: orderDoc.address,
      items: mappedItems,
      timeline,
      coupon: payload.coupon ?? null,
      user: null,
      customer: null,
      type: payload.type,
      source: "POS",
      tableNumber: tableNum,
      note,
      cashTendered,
      changeDue,
      cashierEmail: orderDoc.cashierEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return { success: true, data: created };
  } catch (err) {
    return {
      success: false,
      message: getReadableFirebaseError(
        err,
        "Failed to save POS bill. If permissions were denied, deploy updated firestore.rules first."
      ),
    };
  }
}

// ─── Staff & Admin Roles ───────────────────────────────────────────────────────

export interface StaffMember {
  uid: string;
  email: string;
  name: string;
  role: "SUPER_ADMIN" | "ADMIN" | "MANAGER";
  createdAt: string;
  isProtectedOwner: boolean;
}

const PROTECTED_OWNER_EMAILS = new Set([
  "syedsufiyanali2007890@gmail.com",
  "syedsufiyanali636@gmail.com",
]);

export async function adminFetchStaffMembers(): Promise<ApiResponse<StaffMember[]>> {
  try {
    const [adminsSnap, usersSnap] = await Promise.all([
      getDocs(collection(db, "admins")),
      getDocs(collection(db, "users")),
    ]);

    const userNames = new Map<string, string>();
    usersSnap.docs.forEach((d) => {
      const data = d.data();
      userNames.set(d.id, String(data.name ?? ""));
    });

    const list: StaffMember[] = adminsSnap.docs
      .map((d) => {
        const data = d.data();
        const email = String(data.email ?? "").toLowerCase();
        const rawRole = String(data.role ?? "ADMIN");
        const role: StaffMember["role"] =
          rawRole === "SUPER_ADMIN" || rawRole === "MANAGER" ? rawRole : "ADMIN";
        return {
          uid: d.id,
          email,
          name: userNames.get(d.id) || email.split("@")[0] || "Staff",
          role,
          createdAt: toIsoString(data.createdAt),
          isProtectedOwner: PROTECTED_OWNER_EMAILS.has(email),
        };
      })
      .sort((a, b) => {
        const rank = { SUPER_ADMIN: 0, ADMIN: 1, MANAGER: 2 };
        return rank[a.role] - rank[b.role] || a.email.localeCompare(b.email);
      });

    return { success: true, data: list };
  } catch (err) {
    return {
      success: false,
      message: getReadableFirebaseError(err, "Failed to load staff members."),
    };
  }
}

export async function adminAddStaffMemberByEmail(
  email: string,
  role: "SUPER_ADMIN" | "ADMIN" | "MANAGER"
): Promise<ApiResponse<StaffMember>> {
  try {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes("@")) {
      return { success: false, message: "Enter a valid email address." };
    }

    const usersSnap = await getDocs(collection(db, "users"));
    const match = usersSnap.docs.find(
      (d) => String(d.data().email ?? "").trim().toLowerCase() === normalized
    );
    if (!match) {
      return {
        success: false,
        message:
          "No registered account found with that email. Ask the staff member to sign up and verify their email first.",
      };
    }

    const uid = match.id;
    const userData = match.data();
    const adminRef = doc(db, "admins", uid);
    const existingAdmin = await getDoc(adminRef);

    if (existingAdmin.exists()) {
      await updateDoc(adminRef, { email: normalized, role });
    } else {
      await setDoc(adminRef, {
        uid,
        email: normalized,
        role,
        createdAt: serverTimestamp(),
      });
    }

    await updateDoc(doc(db, "users", uid), {
      role,
      updatedAt: serverTimestamp(),
    });

    return {
      success: true,
      data: {
        uid,
        email: normalized,
        name: String(userData.name ?? normalized.split("@")[0]),
        role,
        createdAt: new Date().toISOString(),
        isProtectedOwner: PROTECTED_OWNER_EMAILS.has(normalized),
      },
    };
  } catch (err) {
    return {
      success: false,
      message: getReadableFirebaseError(err, "Failed to add staff member."),
    };
  }
}

export async function adminUpdateStaffRole(
  uid: string,
  email: string,
  role: "SUPER_ADMIN" | "ADMIN" | "MANAGER"
): Promise<ApiResponse<null>> {
  try {
    if (PROTECTED_OWNER_EMAILS.has(email.trim().toLowerCase()) && role !== "SUPER_ADMIN") {
      return { success: false, message: "Protected owner accounts must remain Super Admin." };
    }

    await updateDoc(doc(db, "admins", uid), { role, email: email.trim().toLowerCase() });
    const userRef = doc(db, "users", uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, { role, updatedAt: serverTimestamp() });
    }
    return { success: true, data: null };
  } catch (err) {
    return {
      success: false,
      message: getReadableFirebaseError(err, "Failed to update staff role."),
    };
  }
}

export async function adminRemoveStaffMember(
  uid: string,
  email: string
): Promise<ApiResponse<null>> {
  try {
    if (PROTECTED_OWNER_EMAILS.has(email.trim().toLowerCase())) {
      return { success: false, message: "Protected owner accounts cannot be removed." };
    }
    await deleteDoc(doc(db, "admins", uid));
    const userRef = doc(db, "users", uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, { role: "CUSTOMER", updatedAt: serverTimestamp() });
    }
    return { success: true, data: null };
  } catch (err) {
    return {
      success: false,
      message: getReadableFirebaseError(err, "Failed to remove staff member."),
    };
  }
}
