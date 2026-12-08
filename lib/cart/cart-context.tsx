"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/lib/auth/useAuth";
import {
  fetchPublicSettings,
  fetchUserCart,
  saveUserCart,
} from "@/lib/firebase/storefront-service";
import { useCartStore } from "@/store/cartStore";
import type { CartItem } from "@/types";

export interface CartSummary {
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}

interface CartContextType {
  cart: CartSummary | null;
  loading: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (item: CartItem) => Promise<void>;
  updateCartQty: (itemId: string, qty: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearAllCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | null>(null);

function mergeCartItems(local: CartItem[], remote: CartItem[]): CartItem[] {
  const merged = [...remote];
  for (const l of local) {
    const idx = merged.findIndex(
      (r) =>
        r.productId === l.productId &&
        r.size === l.size &&
        JSON.stringify(r.extras) === JSON.stringify(l.extras)
    );
    if (idx >= 0) {
      const existing = merged[idx];
      const nextQty = existing.quantity + l.quantity;
      const unitExtras = existing.extras.reduce((s, e) => s + Number(e.price ?? 0), 0);
      merged[idx] = {
        ...existing,
        quantity: nextQty,
        totalPrice: nextQty * (Number(existing.sizePrice ?? 0) + unitExtras),
      };
    } else {
      merged.push(l);
    }
  }
  return merged;
}

async function syncCartWithFirestore(
  user: { id: string; emailVerified?: boolean } | null,
  setItemsLocal: (items: CartItem[]) => void
): Promise<{ deliveryFee: number; freeThreshold: number }> {
  const settings = await fetchPublicSettings();
  const configuredFee = Number(settings.deliveryFee ?? 0);
  const configuredThreshold = Number(settings.freeDeliveryThreshold ?? 500);

  if (user?.id && user.emailVerified) {
    const remote = await fetchUserCart(user.id);
    const currentLocal = useCartStore.getState().items;
    if (remote && remote.items.length > 0 && currentLocal.length === 0) {
      setItemsLocal(remote.items);
    } else if (remote && remote.items.length > 0 && currentLocal.length > 0) {
      const merged = mergeCartItems(currentLocal, remote.items);
      setItemsLocal(merged);
      const sub = merged.reduce((s, i) => s + Number(i.totalPrice ?? 0), 0);
      const fee =
        merged.length === 0 ||
        configuredFee <= 0 ||
        (configuredThreshold > 0 && sub >= configuredThreshold)
          ? 0
          : configuredFee;
      await saveUserCart(user.id, merged, fee);
    } else if (currentLocal.length > 0) {
      const sub = currentLocal.reduce((s, i) => s + Number(i.totalPrice ?? 0), 0);
      const fee =
        configuredFee <= 0 || (configuredThreshold > 0 && sub >= configuredThreshold)
          ? 0
          : configuredFee;
      await saveUserCart(user.id, currentLocal, fee);
    }
  }

  return { deliveryFee: configuredFee, freeThreshold: configuredThreshold };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [freeThreshold, setFreeThreshold] = useState(500);

  const items = useCartStore((s) => s.items);
  const addItemLocal = useCartStore((s) => s.addItem);
  const updateQtyLocal = useCartStore((s) => s.updateQty);
  const removeItemLocal = useCartStore((s) => s.removeItem);
  const clearCartLocal = useCartStore((s) => s.clearCart);
  const setItemsLocal = useCartStore((s) => s.setItems);

  const computeEffectiveDeliveryFee = useCallback(
    (subtotal: number, itemCount: number): number => {
      if (itemCount === 0) return 0;
      if (deliveryFee <= 0) return 0;
      if (freeThreshold > 0 && subtotal >= freeThreshold) return 0;
      return deliveryFee;
    },
    [deliveryFee, freeThreshold]
  );

  const refreshCart = useCallback(async () => {
    try {
      const res = await syncCartWithFirestore(user, setItemsLocal);
      setDeliveryFee(res.deliveryFee);
      setFreeThreshold(res.freeThreshold);
    } catch (err) {
      console.error("Failed to load cart:", err);
    } finally {
      setLoading(false);
    }
  }, [user, setItemsLocal]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    syncCartWithFirestore(user, setItemsLocal)
      .then((res) => {
        if (!active) return;
        setDeliveryFee(res.deliveryFee);
        setFreeThreshold(res.freeThreshold);
      })
      .catch((err) => {
        console.error("Failed to load cart:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user, setItemsLocal]);

  const persistIfVerified = useCallback(
    async (nextItems: CartItem[]) => {
      if (!user?.id || !user.emailVerified) return;
      const subtotal = nextItems.reduce((s, i) => s + Number(i.totalPrice ?? 0), 0);
      const fee = computeEffectiveDeliveryFee(subtotal, nextItems.length);
      await saveUserCart(user.id, nextItems, fee);
    },
    [user, computeEffectiveDeliveryFee]
  );

  const addToCart = useCallback(
    async (item: CartItem) => {
      addItemLocal(item);
      const nextItems = useCartStore.getState().items;
      await persistIfVerified(nextItems);
    },
    [addItemLocal, persistIfVerified]
  );

  const updateCartQty = useCallback(
    async (itemId: string, qty: number) => {
      updateQtyLocal(itemId, qty);
      const nextItems = useCartStore.getState().items;
      await persistIfVerified(nextItems);
    },
    [updateQtyLocal, persistIfVerified]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      removeItemLocal(itemId);
      const nextItems = useCartStore.getState().items;
      await persistIfVerified(nextItems);
    },
    [removeItemLocal, persistIfVerified]
  );

  const clearAllCart = useCallback(async () => {
    clearCartLocal();
    await persistIfVerified([]);
  }, [clearCartLocal, persistIfVerified]);

  const cart = useMemo<CartSummary | null>(() => {
    const subtotal = items.reduce((s, i) => s + Number(i.totalPrice ?? 0), 0);
    const fee = computeEffectiveDeliveryFee(subtotal, items.length);
    return {
      items,
      subtotal,
      deliveryFee: fee,
      totalAmount: subtotal + fee,
    };
  }, [items, computeEffectiveDeliveryFee]);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        refreshCart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearAllCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}