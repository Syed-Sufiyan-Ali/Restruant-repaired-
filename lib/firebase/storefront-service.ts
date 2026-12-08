"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { categories as fallbackCategories, products as fallbackProducts } from "@/lib/data";
import type { CartItem, Category, Product } from "@/types";
import { auth, db, handleFirestoreError, OperationType, toIsoString } from "./client";
import { DEFAULT_STORE_SETTINGS } from "./seed-catalog";

export interface StorefrontSettings {
  restaurantName: string;
  tagline: string;
  phone: string;
  secondaryPhone: string;
  email: string;
  address: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  taxRate: number;
  openingHours: string;
  announcementBanner: string;
  acceptingOrders: boolean;
  acceptingReservations: boolean;
}

export interface StorefrontCategory extends Category {
  sortOrder?: number;
}

export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: { name: string };
}

export interface ValidatedCouponResult {
  code: string;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minOrderAmount: number;
}

export interface SavedAddressItem {
  id: string;
  label: string;
  street: string;
  area: string;
  city: string;
  isDefault: boolean;
}

export interface UserOrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  type: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  estimatedTime: string;
  createdAt: string;
  address?: { street?: string; area?: string; city?: string } | string | null;
  phone?: string | null;
  items: {
    id: string;
    menuItem: { id: string; name: string };
    size?: { id: string; label: string } | null;
    addons?: { id: string; label: string; price: number }[];
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  timeline: { status: string; createdAt: string; note?: string }[];
}

export interface OrderTrackingRecord {
  id: string;
  orderNumber: string;
  status: string;
  type: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  estimatedTime: string;
  address: string;
  items: {
    id: string;
    name: string;
    size?: string | null;
    quantity: number;
    totalPrice: number;
    menuItem?: { name: string };
  }[];
  timeline: { status: string; createdAt: string; note?: string }[];
}

export interface UserReservationRecord {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  partySize: number;
  date: string;
  time: string;
  status: string;
  note?: string | null;
  createdAt: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  pizza: "🍕",
  burgers: "🍔",
  deals: "🔥",
  sides: "🍟",
  drinks: "🥤",
};

const CATEGORY_IMAGES: Record<string, string> = {
  pizza: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&q=80",
  burgers: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80",
  deals: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80",
  sides: "https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400&q=80",
  drinks: "https://images.unsplash.com/photo-1527960471264-932f39eb5846?w=400&q=80",
};

function generateOrderNumber(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "PT";
  const bytes = new Uint8Array(8);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < bytes.length; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function fetchPublicCategories(): Promise<StorefrontCategory[]> {
  try {
    const snap = await getDocs(query(collection(db, "categories"), orderBy("sortOrder", "asc")));
    if (snap.empty) return fallbackCategories;
    const list: StorefrontCategory[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.isActive === false) return;
      const slug = String(data.slug || d.id);
      list.push({
        id: slug,
        name: String(data.name || slug),
        icon: CATEGORY_ICONS[slug] || "🍽️",
        description: String(data.description || ""),
        image: String(data.imageUrl || CATEGORY_IMAGES[slug] || CATEGORY_IMAGES.pizza),
        sortOrder: Number(data.sortOrder ?? 0),
      });
    });
    return list.length > 0 ? list : fallbackCategories;
  } catch (err) {
    console.warn("Using fallback categories:", err);
    return fallbackCategories;
  }
}

export async function fetchPublicMenuItems(): Promise<Product[]> {
  try {
    const snap = await getDocs(query(collection(db, "menuItems"), orderBy("sortOrder", "asc")));
    if (snap.empty) return fallbackProducts;
    const items: Product[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data.isAvailable === false) return;
      const images = Array.isArray(data.images) ? (data.images as { url?: string; isPrimary?: boolean }[]) : [];
      const primaryImg = images.find((i) => i.isPrimary)?.url ?? images[0]?.url ?? "/placeholder.png";
      const sizes = Array.isArray(data.sizes)
        ? (data.sizes as { id?: string; label?: string; priceAddon?: number; serves?: string }[]).map((s, idx) => ({
            id: String(s.id || `${d.id}-size-${idx}`),
            label: String(s.label || "Standard"),
            price: Number(s.priceAddon ?? 0),
            serves: String(s.serves || ""),
          }))
        : [];
      const extras = Array.isArray(data.addons)
        ? (data.addons as { id?: string; label?: string; price?: number }[]).map((a, idx) => ({
            id: String(a.id || `${d.id}-addon-${idx}`),
            label: String(a.label || "Extra"),
            price: Number(a.price ?? 0),
          }))
        : [];
      const ingredients = Array.isArray(data.ingredients)
        ? (data.ingredients as ({ name?: string } | string)[]).map((ing) =>
            typeof ing === "string" ? ing : String(ing.name || "")
          ).filter(Boolean)
        : [];

      const rawTag = String(data.tag || "");
      const validTag: Product["tag"] =
        rawTag === "bestseller" || rawTag === "new" || rawTag === "spicy" || rawTag === "deal"
          ? rawTag
          : undefined;

      items.push({
        id: d.id,
        name: String(data.name || ""),
        description: String(data.description || ""),
        image: primaryImg,
        basePrice: Number(data.basePrice ?? 0),
        category: String(data.categorySlug || data.categoryId || "pizza"),
        tag: validTag,
        sizes: sizes.length > 0 ? sizes : undefined,
        extras: extras.length > 0 ? extras : undefined,
        ingredients,
      });
    });
    return items.length > 0 ? items : fallbackProducts;
  } catch (err) {
    console.warn("Using fallback menu items:", err);
    return fallbackProducts;
  }
}

export async function fetchPublicSettings(): Promise<StorefrontSettings> {
  try {
    const snap = await getDoc(doc(db, "settings", "default"));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const d = snap.data();
    return {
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
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function validateCouponCode(rawCode: string): Promise<{
  success: boolean;
  coupon?: ValidatedCouponResult;
  message?: string;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return { success: false, message: "Enter a valid promo code." };
  }
  try {
    const snap = await getDoc(doc(db, "coupons", code));
    if (!snap.exists()) {
      return { success: false, message: "Promo code not found." };
    }
    const d = snap.data();
    if (!d.isActive) {
      return { success: false, message: "This promo code is currently inactive." };
    }
    if (d.expiresAt && new Date(String(d.expiresAt)).getTime() < Date.now()) {
      return { success: false, message: "This promo code has expired." };
    }
    if (d.maxUses !== null && d.maxUses !== undefined && Number(d.usedCount ?? 0) >= Number(d.maxUses)) {
      return { success: false, message: "This promo code has reached its usage limit." };
    }
    return {
      success: true,
      coupon: {
        code: String(d.code),
        type: d.type === "FLAT" ? "FLAT" : "PERCENTAGE",
        value: Number(d.value),
        minOrderAmount: Number(d.minOrderAmount ?? 0),
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `coupons/${code}`);
  }
}

export async function fetchApprovedReviews(menuItemId: string): Promise<{
  reviews: PublicReview[];
  avgRating: { avg: number | null; count: number };
}> {
  try {
    const snap = await getDocs(
      query(
        collection(db, "reviews"),
        where("menuItemId", "==", menuItemId),
        where("isApproved", "==", true)
      )
    );
    const reviews: PublicReview[] = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          rating: Number(data.rating ?? 5),
          comment: data.comment ? String(data.comment) : null,
          createdAt: toIsoString(data.createdAt),
          user: { name: String(data.userName || "Customer") },
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const count = reviews.length;
    const avg = count > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / count : null;
    return { reviews, avgRating: { avg, count } };
  } catch {
    return { reviews: [], avgRating: { avg: null, count: 0 } };
  }
}

export async function submitItemReview(input: {
  menuItemId: string;
  menuItemName: string;
  menuItemSlug: string;
  rating: number;
  comment?: string;
}): Promise<{ success: boolean; message: string }> {
  const user = auth.currentUser;
  if (!user) return { success: false, message: "Please login to submit a review." };
  if (!user.emailVerified) {
    return { success: false, message: "Please verify your email address before posting a review." };
  }
  const ref = doc(collection(db, "reviews"));
  try {
    await setDoc(ref, {
      userId: user.uid,
      userName: user.displayName || user.email?.split("@")[0] || "Customer",
      userEmail: user.email || "",
      menuItemId: input.menuItemId,
      menuItemName: input.menuItemName,
      menuItemSlug: input.menuItemSlug,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      comment: input.comment?.trim() ? input.comment.trim().slice(0, 500) : null,
      isApproved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { success: true, message: "Review submitted! It will appear once approved." };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${ref.id}`);
  }
}

export async function fetchUserCart(userId: string): Promise<{
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
} | null> {
  try {
    const snap = await getDoc(doc(db, "carts", userId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      items: Array.isArray(d.items) ? (d.items as CartItem[]) : [],
      subtotal: Number(d.subtotal ?? 0),
      deliveryFee: Number(d.deliveryFee ?? 0),
      totalAmount: Number(d.totalAmount ?? 0),
    };
  } catch {
    return null;
  }
}

export async function saveUserCart(
  userId: string,
  items: CartItem[],
  deliveryFee = 0
): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== userId || !user.emailVerified) return;
  const subtotal = items.reduce((s, item) => s + Number(item.totalPrice ?? 0), 0);
  const fee = items.length > 0 ? deliveryFee : 0;
  try {
    await setDoc(doc(db, "carts", userId), {
      userId,
      items,
      subtotal,
      deliveryFee: fee,
      totalAmount: subtotal + fee,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `carts/${userId}`);
  }
}

export async function fetchUserAddresses(userId: string): Promise<SavedAddressItem[]> {
  try {
    const snap = await getDocs(collection(db, "users", userId, "addresses"));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        label: String(data.label || "Home"),
        street: String(data.street || ""),
        area: String(data.area || ""),
        city: String(data.city || "Sukkur"),
        isDefault: Boolean(data.isDefault),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${userId}/addresses`);
  }
}

export async function addUserAddress(
  userId: string,
  input: { label: string; street: string; area: string; city: string; isDefault: boolean }
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error("Please verify your email address before saving delivery addresses.");
  }
  const existing = await fetchUserAddresses(userId);
  const batch = writeBatch(db);
  if (input.isDefault) {
    existing.forEach((addr) => {
      if (addr.isDefault) {
        batch.update(doc(db, "users", userId, "addresses", addr.id), {
          isDefault: false,
          updatedAt: serverTimestamp(),
        });
      }
    });
  }
  const newRef = doc(collection(db, "users", userId, "addresses"));
  batch.set(newRef, {
    userId,
    label: input.label.trim(),
    street: input.street.trim(),
    area: input.area.trim(),
    city: input.city.trim(),
    isDefault: input.isDefault || existing.length === 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${userId}/addresses/${newRef.id}`);
  }
}

export async function setDefaultUserAddress(userId: string, addressId: string): Promise<void> {
  const existing = await fetchUserAddresses(userId);
  const batch = writeBatch(db);
  existing.forEach((addr) => {
    batch.update(doc(db, "users", userId, "addresses", addr.id), {
      isDefault: addr.id === addressId,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}/addresses/${addressId}`);
  }
}

export async function deleteUserAddress(userId: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "users", userId, "addresses", addressId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/addresses/${addressId}`);
  }
}

export async function placeOrderFirestore(input: {
  guestName: string;
  guestPhone: string;
  guestAddress: string;
  addressObj?: SavedAddressItem | null;
  type: "DELIVERY" | "PICKUP";
  paymentMethod: "cod" | "jazzcash" | "easypaisa";
  coupon?: ValidatedCouponResult | null;
  note?: string;
  items: CartItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
}): Promise<{ orderNumber: string }> {
  const currentUser = auth.currentUser;
  if (currentUser && !currentUser.emailVerified) {
    throw new Error(
      "Please verify your email address before placing an order while signed in. Check your inbox or verify from your Profile."
    );
  }

  const orderNumber = generateOrderNumber();
  const nowIso = new Date().toISOString();
  const estimatedTime = input.type === "PICKUP" ? "20-25 mins" : "35-45 mins";
  const initialTimeline = [
    {
      status: "PENDING",
      createdAt: nowIso,
      note: "Order received by Pizza Town",
    },
  ];

  const mappedItems = input.items.map((item, idx) => {
    const extrasPrice = (item.extras ?? []).reduce((s, ex) => s + Number(ex.price ?? 0), 0);
    const unitPrice = Number(item.sizePrice ?? 0) + extrasPrice;
    const totalPrice = Number(item.totalPrice ?? unitPrice * item.quantity);
    return {
      id: `${orderNumber}-item-${idx}`,
      menuItem: {
        id: item.productId,
        name: item.name,
        images: item.image ? [{ id: `img-${idx}`, url: item.image, isPrimary: true }] : [],
      },
      size: item.size ? { id: item.sizeId || "standard", label: item.size } : null,
      addons: (item.extras ?? []).map((ex) => ({
        id: ex.id,
        label: ex.label,
        price: Number(ex.price),
      })),
      quantity: Number(item.quantity),
      unitPrice,
      totalPrice,
    };
  });

  const trackingItems = input.items.map((item, idx) => ({
    id: `${orderNumber}-item-${idx}`,
    name: item.name,
    size: item.size || null,
    quantity: Number(item.quantity),
    totalPrice: Number(item.totalPrice ?? 0),
    menuItem: { name: item.name },
  }));

  const deliveryArea =
    input.type === "PICKUP"
      ? "Self Pickup · Military Road, Sukkur"
      : input.addressObj
      ? `${input.addressObj.area}, ${input.addressObj.city}`
      : "Sukkur Delivery";

  const orderPayload: Record<string, unknown> = {
    orderNumber,
    userId: currentUser ? currentUser.uid : null,
    type: input.type,
    status: "PENDING",
    paymentMethod: input.paymentMethod,
    paymentStatus: "UNPAID",
    subtotal: Number(input.subtotal),
    discountAmount: Number(input.discountAmount),
    deliveryFee: Number(input.deliveryFee),
    taxAmount: Number(input.taxAmount),
    totalAmount: Number(input.totalAmount),
    estimatedTime,
    guestName: input.guestName.trim(),
    guestPhone: input.guestPhone.trim(),
    guestAddress: input.guestAddress.trim(),
    note: input.note?.trim() ? input.note.trim() : null,
    items: mappedItems,
    timeline: initialTimeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.addressObj) {
    orderPayload.address = input.addressObj;
  }
  if (currentUser) {
    orderPayload.user = {
      id: currentUser.uid,
      name: input.guestName.trim(),
      email: currentUser.email || null,
      phone: input.guestPhone.trim(),
    };
  }
  if (input.coupon) {
    orderPayload.coupon = {
      id: input.coupon.code,
      code: input.coupon.code,
      type: input.coupon.type,
      value: input.coupon.value,
    };
  }

  const batch = writeBatch(db);
  batch.set(doc(db, "orders", orderNumber), orderPayload);
  batch.set(doc(db, "orderTrackings", orderNumber), {
    orderNumber,
    status: "PENDING",
    type: input.type,
    paymentMethod: input.paymentMethod,
    paymentStatus: "UNPAID",
    subtotal: Number(input.subtotal),
    discountAmount: Number(input.discountAmount),
    deliveryFee: Number(input.deliveryFee),
    taxAmount: Number(input.taxAmount),
    totalAmount: Number(input.totalAmount),
    estimatedTime,
    deliveryArea,
    items: trackingItems,
    timeline: initialTimeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (currentUser && currentUser.emailVerified) {
    batch.set(doc(db, "carts", currentUser.uid), {
      userId: currentUser.uid,
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      totalAmount: 0,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { orderNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderNumber}`);
  }
}

function mapTrackingSnapshot(id: string, d: Record<string, unknown>): OrderTrackingRecord {
  return {
    id,
    orderNumber: String(d.orderNumber ?? id),
    status: String(d.status ?? "PENDING"),
    type: String(d.type ?? "DELIVERY"),
    paymentMethod: String(d.paymentMethod ?? "cod"),
    paymentStatus: String(d.paymentStatus ?? "UNPAID"),
    subtotal: Number(d.subtotal ?? 0),
    discountAmount: Number(d.discountAmount ?? 0),
    deliveryFee: Number(d.deliveryFee ?? 0),
    taxAmount: Number(d.taxAmount ?? 0),
    totalAmount: Number(d.totalAmount ?? 0),
    estimatedTime: String(d.estimatedTime ?? "35-45 mins"),
    address: String(d.deliveryArea ?? "Sukkur"),
    items: Array.isArray(d.items) ? (d.items as OrderTrackingRecord["items"]) : [],
    timeline: Array.isArray(d.timeline) ? (d.timeline as OrderTrackingRecord["timeline"]) : [],
  };
}

export async function fetchOrderTracking(orderNumber: string): Promise<OrderTrackingRecord | null> {
  const cleaned = orderNumber.trim().replace(/^#/, "").toUpperCase();
  if (!cleaned || !/^[A-Za-z0-9_-]{4,128}$/.test(cleaned)) return null;
  try {
    const snap = await getDoc(doc(db, "orderTrackings", cleaned));
    if (!snap.exists()) return null;
    return mapTrackingSnapshot(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `orderTrackings/${cleaned}`);
  }
}

export function subscribeOrderTracking(
  orderNumber: string,
  onData: (tracking: OrderTrackingRecord | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const cleaned = orderNumber.trim().replace(/^#/, "").toUpperCase();
  return onSnapshot(
    doc(db, "orderTrackings", cleaned),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(mapTrackingSnapshot(snap.id, snap.data() as Record<string, unknown>));
      }
    },
    (err) => {
      if (onError) onError(err.message);
      handleFirestoreError(err, OperationType.GET, `orderTrackings/${cleaned}`);
    }
  );
}

export async function fetchUserOrders(userId: string): Promise<UserOrderRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "orders"), where("userId", "==", userId))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          orderNumber: String(data.orderNumber ?? d.id),
          status: String(data.status ?? "PENDING"),
          type: String(data.type ?? "DELIVERY"),
          paymentMethod: String(data.paymentMethod ?? "cod"),
          paymentStatus: String(data.paymentStatus ?? "UNPAID"),
          subtotal: Number(data.subtotal ?? 0),
          discountAmount: Number(data.discountAmount ?? 0),
          deliveryFee: Number(data.deliveryFee ?? 0),
          taxAmount: Number(data.taxAmount ?? 0),
          totalAmount: Number(data.totalAmount ?? 0),
          estimatedTime: String(data.estimatedTime ?? "35-45 mins"),
          createdAt: toIsoString(data.createdAt),
          address: (data.address as UserOrderRecord["address"]) ?? String(data.guestAddress ?? ""),
          phone: data.guestPhone ? String(data.guestPhone) : null,
          items: Array.isArray(data.items) ? (data.items as UserOrderRecord["items"]) : [],
          timeline: Array.isArray(data.timeline) ? (data.timeline as UserOrderRecord["timeline"]) : [],
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "orders");
  }
}

export async function cancelUserOrder(orderId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error("Please verify your email address before cancelling an order.");
  }
  const orderRef = doc(db, "orders", orderId);
  const trackingRef = doc(db, "orderTrackings", orderId);
  try {
    const snap = await getDoc(orderRef);
    if (!snap.exists()) throw new Error("Order not found.");
    const data = snap.data();
    const timeline = Array.isArray(data.timeline) ? [...data.timeline] : [];
    timeline.push({
      status: "CANCELLED",
      createdAt: new Date().toISOString(),
      note: "Cancelled by customer",
    });

    const batch = writeBatch(db);
    batch.update(orderRef, {
      status: "CANCELLED",
      timeline,
      updatedAt: serverTimestamp(),
    });
    batch.update(trackingRef, {
      status: "CANCELLED",
      timeline,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchUserReservations(userId: string): Promise<UserReservationRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "reservations"), where("userId", "==", userId))
    );
    return snap.docs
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
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "reservations");
  }
}

export async function createUserReservation(input: {
  name: string;
  phone: string;
  date: string;
  time: string;
  partySize: number;
  note?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please login to book a table.");
  if (!user.emailVerified) {
    throw new Error("Please verify your email address before submitting a table reservation.");
  }
  const ref = doc(collection(db, "reservations"));
  try {
    await setDoc(ref, {
      userId: user.uid,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: user.email || null,
      partySize: Math.min(20, Math.max(1, Math.round(input.partySize))),
      date: input.date,
      time: input.time,
      status: "PENDING",
      note: input.note?.trim() ? input.note.trim().slice(0, 300) : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reservations/${ref.id}`);
  }
}

export async function cancelUserReservation(reservationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, "reservations", reservationId), {
      status: "CANCELLED",
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reservations/${reservationId}`);
  }
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<void> {
  const ref = doc(collection(db, "contactMessages"));
  try {
    await setDoc(ref, {
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() ? input.phone.trim() : null,
      subject: input.subject.trim(),
      message: input.message.trim(),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contactMessages/${ref.id}`);
  }
}
