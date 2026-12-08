"use client";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { categories as seedCategories, products as seedProducts } from "@/lib/data";
import { db, handleFirestoreError, OperationType } from "./client";

const CATEGORY_IMAGES: Record<string, string> = {
  pizza: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&q=80",
  burgers: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80",
  deals: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80",
  sides: "https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?w=400&q=80",
  drinks: "https://images.unsplash.com/photo-1527960471264-932f39eb5846?w=400&q=80",
};

export const DEFAULT_STORE_SETTINGS = {
  restaurantName: "Pizza Town",
  tagline: "Sukkur's Favourite Wood-Fired Pizzas & Loaded Burgers",
  phone: "0331-5633133",
  secondaryPhone: "0311-5633133",
  email: "syedsufiyanali636@gmail.com",
  address: "Military Road Near Public School, Sukkur, Sindh 65200",
  deliveryFee: 0,
  freeDeliveryThreshold: 500,
  taxRate: 0,
  openingHours: "Mon-Sat: 12:00 PM - 1:00 AM · Sun: 10:00 AM - 12:00 AM",
  announcementBanner: "Free home delivery on orders above Rs. 500 — Call 0331-5633133",
  acceptingOrders: true,
  acceptingReservations: true,
};

let seedPromise: Promise<void> | null = null;

/**
 * Idempotently seeds categories, menuItems, a starter coupon, and default settings
 * when an authenticated & email-verified admin opens the admin portal.
 */
export async function ensureCatalogSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingCats = await getDocs(query(collection(db, "categories"), limit(1)));
      if (!existingCats.empty) {
        const settingsSnap = await getDoc(doc(db, "settings", "default"));
        if (!settingsSnap.exists()) {
          const b = writeBatch(db);
          b.set(doc(db, "settings", "default"), {
            ...DEFAULT_STORE_SETTINGS,
            updatedAt: serverTimestamp(),
          });
          await b.commit();
        }
        return;
      }

      const batch = writeBatch(db);

      seedCategories.forEach((cat, idx) => {
        batch.set(doc(db, "categories", cat.id), {
          name: cat.name,
          slug: cat.id,
          description: cat.description,
          imageUrl: cat.image || CATEGORY_IMAGES[cat.id] || "",
          sortOrder: idx,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const categoryNameMap = new Map(seedCategories.map((c) => [c.id, c.name]));

      seedProducts.forEach((p, idx) => {
        const catSlug = p.category || "pizza";
        batch.set(doc(db, "menuItems", p.id), {
          name: p.name,
          slug: p.id,
          description: p.description || "",
          categoryId: catSlug,
          categorySlug: catSlug,
          categoryName: categoryNameMap.get(catSlug) || catSlug,
          basePrice: p.basePrice,
          tag: p.tag || "",
          sortOrder: idx,
          isAvailable: true,
          isFeatured: p.tag === "bestseller" || p.tag === "new",
          images: p.image
            ? [{ id: `${p.id}-img-0`, url: p.image, altText: p.name, isPrimary: true }]
            : [],
          sizes: (p.sizes ?? []).map((s, sIdx) => ({
            id: s.id || `${p.id}-size-${sIdx}`,
            label: s.label,
            priceAddon: s.price,
            serves: s.serves || "",
            isDefault: sIdx === 0,
          })),
          addons: (p.extras ?? []).map((ex, eIdx) => ({
            id: ex.id || `${p.id}-addon-${eIdx}`,
            label: ex.label,
            price: ex.price,
          })),
          ingredients: (p.ingredients ?? []).map((name) => ({ name })),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, "coupons", "PIZZA10"), {
        code: "PIZZA10",
        type: "PERCENTAGE",
        value: 10,
        minOrderAmount: 500,
        maxUses: 1000,
        usedCount: 0,
        isActive: true,
        expiresAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, "settings", "default"), {
        ...DEFAULT_STORE_SETTINGS,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "categories|menuItems|coupons|settings");
    }
  })();

  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}
