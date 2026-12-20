"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Banknote,
  Check,
  ChefHat,
  CreditCard,
  Minus,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Truck,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { useToast } from "@/components/admin/ui/Toaster";
import {
  ThermalReceiptModal,
  type ReceiptMode,
} from "@/components/admin/pos/ThermalReceipt";

import { fetchCategories, fetchMenuItems, type MenuCategory, type MenuItem } from "@/lib/admin/menu-api";
import { fetchCoupons, type CouponItem } from "@/lib/admin/coupons-api";
import { fetchStoreSettings, type StoreSettings } from "@/lib/admin/settings-api";
import { fetchOrders } from "@/lib/admin/orders-api";
import { useAdminAuth } from "@/lib/admin/hooks";
import { adminCreatePosOrder } from "@/lib/firebase/admin-service";
import type { Order } from "@/lib/admin/types";
import { cn, formatCurrency } from "@/lib/admin/utils";

type PosOrderType = "DINE_IN" | "PICKUP" | "DELIVERY";
type PosPaymentMethod = "cash" | "card" | "jazzcash" | "easypaisa" | "cod";
type PosInitialStatus = "CONFIRMED" | "PREPARING" | "DELIVERED";

interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  imageUrl?: string | null;
  size: { id: string; label: string; priceAddon: number } | null;
  addons: { id: string; label: string; price: number }[];
  quantity: number;
  unitPrice: number;
}

const ORDER_TYPES: { id: PosOrderType; label: string; icon: React.ElementType }[] = [
  { id: "DINE_IN", label: "Dine-In", icon: UtensilsCrossed },
  { id: "PICKUP", label: "Takeaway", icon: ShoppingBag },
  { id: "DELIVERY", label: "Delivery", icon: Truck },
];

const PAYMENT_METHODS: { id: PosPaymentMethod; label: string; icon: React.ElementType }[] = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "card", label: "Card", icon: CreditCard },
  { id: "jazzcash", label: "JazzCash", icon: Smartphone },
  { id: "easypaisa", label: "EasyPaisa", icon: Smartphone },
  { id: "cod", label: "COD", icon: Truck },
];

function getAddonPrice(addon: { price: number | string; priceAddon: number | string }): number {
  const n = Number(addon.price ?? addon.priceAddon ?? 0);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function getPrimaryImage(item: MenuItem): string | null {
  const imgs = item.images ?? [];
  const primary = imgs.find((i) => i.isPrimary) ?? imgs[0];
  return primary?.url || null;
}

export function PosBillBuilder() {
  const { toast } = useToast();
  const { user } = useAdminAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [recentPosOrders, setRecentPosOrders] = useState<Order[]>([]);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const [pickingItem, setPickingItem] = useState<MenuItem | null>(null);
  const [selectedSizeId, setSelectedSizeId] = useState<string>("");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [pickerQty, setPickerQty] = useState<number>(1);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<PosOrderType>("DINE_IN");
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("Walk-In Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [note, setNote] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponItem | null>(null);
  const [manualDiscountMode, setManualDiscountMode] = useState<"flat" | "percent">("flat");
  const [manualDiscountValue, setManualDiscountValue] = useState<string>("");
  const [taxRateOverride, setTaxRateOverride] = useState<string>("0");
  const [deliveryFeeOverride, setDeliveryFeeOverride] = useState<string>("0");

  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash");
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "UNPAID">("PAID");
  const [initialStatus, setInitialStatus] = useState<PosInitialStatus>("DELIVERED");
  const [cashTendered, setCashTendered] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null);
  const [previewMode, setPreviewMode] = useState<ReceiptMode>("customer");
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const justAddedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (justAddedTimerRef.current) {
        clearTimeout(justAddedTimerRef.current);
      }
    };
  }, []);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [catRes, itemRes, couponRes, settingsRes, recentRes] = await Promise.all([
      fetchCategories(false),
      fetchMenuItems({ page: 1, limit: 500 }),
      fetchCoupons(),
      fetchStoreSettings(),
      fetchOrders({ page: 1, pageSize: 20 }),
    ]);
    setLoading(false);

    if (!catRes.success && !itemRes.success) {
      setError(itemRes.message || catRes.message || "Failed to load POS catalog.");
      return;
    }

    if (catRes.success) setCategories(catRes.data);
    if (itemRes.success) {
      setMenuItems(itemRes.data.items.filter((i) => i.isAvailable));
    }
    if (couponRes.success) setCoupons(couponRes.data);
    if (settingsRes.success) {
      setSettings(settingsRes.data);
      setTaxRateOverride(String(settingsRes.data.taxRate ?? 0));
      setDeliveryFeeOverride(String(settingsRes.data.deliveryFee ?? 0));
    }
    if (recentRes.success) {
      setRecentPosOrders(
        recentRes.data.items.filter((o) => o.source === "POS").slice(0, 8)
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCategories(false),
      fetchMenuItems({ page: 1, limit: 500 }),
      fetchCoupons(),
      fetchStoreSettings(),
      fetchOrders({ page: 1, pageSize: 20 }),
    ]).then(([catRes, itemRes, couponRes, settingsRes, recentRes]) => {
      if (!active) return;
      setLoading(false);

      if (!catRes.success && !itemRes.success) {
        setError(itemRes.message || catRes.message || "Failed to load POS catalog.");
        return;
      }

      if (catRes.success) setCategories(catRes.data);
      if (itemRes.success) {
        setMenuItems(itemRes.data.items.filter((i) => i.isAvailable));
      }
      if (couponRes.success) setCoupons(couponRes.data);
      if (settingsRes.success) {
        setSettings(settingsRes.data);
        setTaxRateOverride(String(settingsRes.data.taxRate ?? 0));
        setDeliveryFeeOverride(String(settingsRes.data.deliveryFee ?? 0));
      }
      if (recentRes.success) {
        setRecentPosOrders(
          recentRes.data.items.filter((o) => o.source === "POS").slice(0, 8)
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function handleOrderTypeChange(nextType: PosOrderType) {
    setOrderType(nextType);
    if (nextType === "DELIVERY") {
      setPaymentMethod("cod");
      setPaymentStatus("UNPAID");
      setInitialStatus("CONFIRMED");
    } else {
      setPaymentMethod("cash");
      setPaymentStatus("PAID");
      setInitialStatus(nextType === "DINE_IN" ? "CONFIRMED" : "DELIVERED");
    }
  }

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catMatch =
        activeCategory === "all" ||
        item.categoryId === activeCategory ||
        item.category?.slug === activeCategory;
      if (!catMatch) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        (item.category?.name ?? "").toLowerCase().includes(term) ||
        (item.tag ?? "").toLowerCase().includes(term)
      );
    });
  }, [menuItems, activeCategory, search]);

  function addLineToCart(
    item: MenuItem,
    size: { id: string; label: string; priceAddon: number } | null,
    addons: { id: string; label: string; price: number }[],
    qty: number
  ) {
    const sortedAddonIds = [...addons].map((a) => a.id).sort().join(",");
    const key = `${item.id}::${size?.id ?? "base"}::${sortedAddonIds}`;
    const addonTotal = addons.reduce((sum, a) => sum + a.price, 0);
    const unitPrice = Math.max(0, Number(item.basePrice) + (size?.priceAddon ?? 0) + addonTotal);

    setCart((prev) => {
      const existing = prev.find((line) => line.key === key);
      if (existing) {
        return prev.map((line) =>
          line.key === key ? { ...line, quantity: Math.min(999, line.quantity + qty) } : line
        );
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          imageUrl: getPrimaryImage(item),
          size,
          addons,
          quantity: qty,
          unitPrice,
        },
      ];
    });

    setJustAddedId(item.id);
    if (justAddedTimerRef.current) {
      clearTimeout(justAddedTimerRef.current);
    }
    justAddedTimerRef.current = setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 650);
  }

  const cartQtyByItemId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of cart) {
      map[line.menuItemId] = (map[line.menuItemId] ?? 0) + line.quantity;
    }
    return map;
  }, [cart]);

  function handleMenuItemClick(item: MenuItem) {
    const hasSizes = (item.sizes?.length ?? 0) > 0;
    const hasAddons = (item.addons?.length ?? 0) > 0;
    if (!hasSizes && !hasAddons) {
      addLineToCart(item, null, [], 1);
      return;
    }
    const defaultSize =
      item.sizes?.find((s) => s.isDefault) ?? item.sizes?.[0] ?? null;
    setPickingItem(item);
    setSelectedSizeId(defaultSize?.id ?? "");
    setSelectedAddonIds([]);
    setPickerQty(1);
  }

  function confirmPicker() {
    if (!pickingItem) return;
    const sizeObj =
      pickingItem.sizes?.find((s) => s.id === selectedSizeId) ?? null;
    const addonsArr = (pickingItem.addons ?? [])
      .filter((a) => selectedAddonIds.includes(a.id))
      .map((a) => ({ id: a.id, label: a.label, price: getAddonPrice(a) }));
    addLineToCart(
      pickingItem,
      sizeObj
        ? { id: sizeObj.id, label: sizeObj.label, priceAddon: Number(sizeObj.priceAddon) || 0 }
        : null,
      addonsArr,
      pickerQty
    );
    setPickingItem(null);
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((line) =>
          line.key === key ? { ...line, quantity: line.quantity + delta } : line
        )
        .filter((line) => line.quantity > 0)
    );
  }

  function removeLine(key: string) {
    setCart((prev) => prev.filter((line) => line.key !== key));
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    [cart]
  );

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon || subtotal <= 0) return 0;
    if (subtotal < appliedCoupon.minOrderAmount) return 0;
    if (appliedCoupon.type === "PERCENTAGE") {
      return Math.round((subtotal * appliedCoupon.value) / 100);
    }
    return Math.round(appliedCoupon.value);
  }, [appliedCoupon, subtotal]);

  const manualDiscount = useMemo(() => {
    if (appliedCoupon || subtotal <= 0) return 0;
    const raw = Number(manualDiscountValue);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    if (manualDiscountMode === "percent") {
      return Math.round((subtotal * Math.min(100, raw)) / 100);
    }
    return Math.round(raw);
  }, [appliedCoupon, manualDiscountMode, manualDiscountValue, subtotal]);

  const discountAmount = Math.min(subtotal, couponDiscount + manualDiscount);
  const taxableBase = Math.max(0, subtotal - discountAmount);
  const effectiveTaxRate = Math.max(0, Math.min(50, Number(taxRateOverride) || 0));
  const taxAmount = Math.round((taxableBase * effectiveTaxRate) / 100);

  const deliveryFee = useMemo(() => {
    if (orderType !== "DELIVERY" || subtotal <= 0) return 0;
    const fee = Math.max(0, Number(deliveryFeeOverride) || 0);
    const threshold = settings?.freeDeliveryThreshold ?? 0;
    if (threshold > 0 && subtotal >= threshold && Number(deliveryFeeOverride) === (settings?.deliveryFee ?? 0)) {
      return 0;
    }
    return Math.round(fee);
  }, [orderType, subtotal, deliveryFeeOverride, settings]);

  const grandTotal = Math.max(0, taxableBase + taxAmount + deliveryFee);
  const cashTenderedNum = Number(cashTendered);

  function handleApplyCoupon() {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    const match = coupons.find((c) => c.code.toUpperCase() === code);
    if (!match) {
      toast("Coupon code not found.", "error");
      return;
    }
    if (!match.isActive) {
      toast("That coupon is inactive.", "error");
      return;
    }
    if (match.expiresAt && new Date(match.expiresAt).getTime() < Date.now()) {
      toast("That coupon has expired.", "error");
      return;
    }
    if (match.maxUses != null && match.usedCount >= match.maxUses) {
      toast("That coupon has reached its usage limit.", "error");
      return;
    }
    if (subtotal < match.minOrderAmount) {
      toast(
        `Minimum order of ${formatCurrency(match.minOrderAmount)} required for ${match.code}.`,
        "error"
      );
      return;
    }
    setAppliedCoupon(match);
    setManualDiscountValue("");
    toast(`Coupon ${match.code} applied.`, "success");
  }

  function resetBill() {
    setCart([]);
    setTableNumber("");
    setCustomerName("Walk-In Customer");
    setCustomerPhone("");
    setCustomerAddress("");
    setNote("");
    setCouponCode("");
    setAppliedCoupon(null);
    setManualDiscountValue("");
    setCashTendered("");
    if (settings) {
      setTaxRateOverride(String(settings.taxRate ?? 0));
      setDeliveryFeeOverride(String(settings.deliveryFee ?? 0));
    }
  }

  async function handleGenerateBill() {
    if (cart.length === 0) {
      toast("Add at least one item to generate a bill.", "error");
      return;
    }
    if (orderType === "DELIVERY" && !customerAddress.trim()) {
      toast("Enter a delivery address for delivery orders.", "error");
      return;
    }
    if (
      paymentMethod === "cash" &&
      paymentStatus === "PAID" &&
      cashTendered.trim() !== "" &&
      cashTenderedNum < grandTotal
    ) {
      toast("Cash tendered is less than the grand total.", "error");
      return;
    }

    setSubmitting(true);
    const res = await adminCreatePosOrder({
      type: orderType,
      status: initialStatus,
      paymentMethod,
      paymentStatus,
      tableNumber: orderType === "DINE_IN" ? tableNumber.trim() || null : null,
      customerName: customerName.trim() || "Walk-In Customer",
      customerPhone: customerPhone.trim(),
      customerAddress: orderType === "DELIVERY" ? customerAddress.trim() : "",
      note: note.trim() || null,
      items: cart.map((line) => ({
        menuItemId: line.menuItemId,
        name: line.name,
        imageUrl: line.imageUrl ?? null,
        size: line.size ? { id: line.size.id, label: line.size.label } : null,
        addons: line.addons,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
      discountAmount,
      coupon: appliedCoupon
        ? {
            id: appliedCoupon.id,
            code: appliedCoupon.code,
            type: appliedCoupon.type,
            value: appliedCoupon.value,
          }
        : null,
      deliveryFee,
      taxAmount,
      cashTendered:
        paymentMethod === "cash" && cashTendered.trim() !== "" && Number.isFinite(cashTenderedNum)
          ? cashTenderedNum
          : null,
      cashierEmail: user?.email ?? null,
    });
    setSubmitting(false);

    if (!res.success) {
      toast(res.message, "error");
      return;
    }

    toast(`Bill ${res.data.orderNumber} saved and ready to print.`, "success");
    setRecentPosOrders((prev) => [res.data, ...prev].slice(0, 8));
    setPreviewMode("customer");
    setPreviewOrder(res.data);
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8">
        <LoadingScreen />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-8">
        <ErrorState message={error} onRetry={loadPosData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT: Menu Browser */}
        <div className="flex flex-col gap-4 xl:col-span-7">
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pizzas, burgers, drinks, deals…"
                className="h-10 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] pl-9 pr-9 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              <motion.button
                type="button"
                whileHover={activeCategory === "all" ? undefined : { y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setActiveCategory("all")}
                className={cn(
                  "relative shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  activeCategory === "all"
                    ? "text-white"
                    : "border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)]/50 hover:text-[var(--admin-text)]"
                )}
              >
                {activeCategory === "all" && (
                  <motion.span
                    layoutId="pos-category-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--admin-ember)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.65)]"
                  />
                )}
                <span className="relative z-10">All Items ({menuItems.length})</span>
              </motion.button>
              {categories.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <motion.button
                    key={cat.id}
                    type="button"
                    whileHover={active ? undefined : { y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setActiveCategory(cat.id)}
                    className={cn(
                      "relative shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "text-white"
                        : "border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)]/50 hover:text-[var(--admin-text)]"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pos-category-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--admin-ember)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.65)]"
                      />
                    )}
                    <span className="relative z-10">{cat.name}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface)] p-8 text-center">
              <UtensilsCrossed className="mb-2 h-8 w-8 text-[var(--admin-text-faint)]" />
              <p className="text-sm font-medium text-[var(--admin-text)]">No matching menu items</p>
              <p className="mt-1 text-xs text-[var(--admin-text-muted)]">
                Try another search term or category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
              {filteredItems.map((item) => {
                const img = getPrimaryImage(item);
                const hasOptions = (item.sizes?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0;
                const qtyInCart = cartQtyByItemId[item.id] ?? 0;
                const isJustAdded = justAddedId === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    layout="position"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.965 }}
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    onClick={() => handleMenuItemClick(item)}
                    className={cn(
                      "group relative flex flex-col overflow-hidden rounded-2xl border bg-[var(--admin-surface)] text-left transition-[border-color,background-color,box-shadow] duration-200",
                      isJustAdded || qtyInCart > 0
                        ? "admin-selected-ring bg-[var(--admin-surface-2)]"
                        : "border-[var(--admin-border)] hover:border-[var(--admin-ember)]/70 hover:bg-[var(--admin-surface-2)] hover:shadow-[0_12px_26px_-12px_rgba(255,107,53,0.35)]"
                    )}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--admin-surface-2)]">
                      {img ? (
                        <img
                          src={img}
                          alt={item.name}
                          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-108"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-3xl transition-transform duration-300 group-hover:scale-110">
                          🍕
                        </div>
                      )}
                      {item.tag && (
                        <span className="absolute left-2 top-2 rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {item.tag}
                        </span>
                      )}
                      <AnimatePresence>
                        {qtyInCart > 0 && (
                          <motion.span
                            key={`qty-${item.id}`}
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.5, opacity: 0 }}
                            transition={{ type: "spring", stiffness: 500, damping: 24 }}
                            className="absolute bottom-2 left-2 rounded-lg bg-[var(--admin-ember)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white shadow-md"
                          >
                            {qtyInCart} in bill
                          </motion.span>
                        )}
                      </AnimatePresence>
                      {hasOptions && (
                        <span className="absolute right-2 top-2 rounded-lg bg-[var(--admin-ember)] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                          Options
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <div>
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--admin-text)] transition-colors group-hover:text-[var(--admin-ember)]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[var(--admin-text-muted)]">
                          {item.category?.name}
                        </p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold tabular-nums text-[var(--admin-ember)]">
                          {formatCurrency(item.basePrice)}
                        </span>
                        <span
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-lg transition-all duration-200",
                            isJustAdded
                              ? "scale-110 bg-[var(--admin-basil)] text-white"
                              : qtyInCart > 0
                              ? "bg-[var(--admin-ember)] text-white"
                              : "bg-[var(--admin-ember-soft)] text-[var(--admin-ember)] group-hover:scale-105 group-hover:bg-[var(--admin-ember)] group-hover:text-white"
                          )}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {isJustAdded ? (
                              <motion.span
                                key="check"
                                initial={{ scale: 0.4, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.4, opacity: 0 }}
                                transition={{ duration: 0.14 }}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </motion.span>
                            ) : (
                              <motion.span
                                key="plus"
                                initial={{ scale: 0.6, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.6, opacity: 0 }}
                                transition={{ duration: 0.14 }}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Active Bill Panel */}
        <div className="xl:col-span-5">
          <div className="sticky top-20 flex flex-col gap-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--admin-ember-soft)] text-[var(--admin-ember)]">
                  <ReceiptText className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[var(--admin-text)]">Current Bill</h2>
                  <p className="text-[11px] text-[var(--admin-text-muted)] tabular-nums">
                    {cart.reduce((s, l) => s + l.quantity, 0)} item(s)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetBill}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--admin-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-1">
              {ORDER_TYPES.map((t) => {
                const Icon = t.icon;
                const active = orderType === t.id;
                return (
                  <motion.button
                    key={t.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleOrderTypeChange(t.id)}
                    className={cn(
                      "relative flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors",
                      active
                        ? "text-white"
                        : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)]/70 hover:text-[var(--admin-text)]"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pos-order-type-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--admin-ember)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.65)]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5" />
                      {t.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer Name"
                className="h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
              />
              {orderType === "DINE_IN" && (
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="Table # (e.g. 4, Rooftop-2)"
                  className="col-span-2 h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              )}
              {orderType === "DELIVERY" && (
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Delivery Address *"
                  className="col-span-2 h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              )}
            </div>

            <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--admin-border)] py-8 text-center">
                  <p className="text-xs font-medium text-[var(--admin-text-muted)]">
                    Tap menu items on the left to add them to this bill.
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {cart.map((line) => (
                    <motion.div
                      key={line.key}
                      layout
                      initial={{ opacity: 0, x: 14, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -16, scale: 0.95 }}
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-2.5 transition-colors hover:border-[var(--admin-ember)]/45 hover:bg-[var(--admin-surface-hover)]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--admin-text)]">
                          {line.name}
                        </p>
                        {(line.size || line.addons.length > 0) && (
                          <p className="mt-0.5 text-[10px] leading-tight text-[var(--admin-text-muted)]">
                            {[
                              line.size ? line.size.label : "",
                              line.addons.length > 0
                                ? `+ ${line.addons.map((a) => a.label).join(", ")}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        <p className="mt-0.5 text-[10px] tabular-nums text-[var(--admin-text-faint)]">
                          {formatCurrency(line.unitPrice)} each
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="text-xs font-bold tabular-nums text-[var(--admin-text)]">
                          {formatCurrency(line.unitPrice * line.quantity)}
                        </span>
                        <div className="flex items-center gap-1">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => updateQty(line.key, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] transition-colors hover:border-[var(--admin-ember)]/60 hover:bg-[var(--admin-surface-hover)]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </motion.button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums text-[var(--admin-text)]">
                            {line.quantity}
                          </span>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => updateQty(line.key, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] transition-colors hover:border-[var(--admin-ember)]/60 hover:bg-[var(--admin-surface-hover)]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            onClick={() => removeLine(line.key)}
                            className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-md text-[var(--admin-crust)] transition-colors hover:bg-[var(--admin-crust-soft)]"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-3 w-3" />
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              placeholder="Kitchen note (e.g. extra crispy, less spicy, no onions)"
              className="h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:border-[var(--admin-ember)] focus:outline-none"
            />

            <div className="space-y-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--admin-text-muted)]">
                <Tag className="h-3 w-3" />
                Discount / Coupon
              </div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-lg border border-[var(--admin-basil)]/40 bg-[var(--admin-basil-soft)] px-3 py-1.5 text-xs">
                  <span className="font-semibold text-[var(--admin-basil)]">
                    {appliedCoupon.code} applied (
                    {appliedCoupon.type === "PERCENTAGE"
                      ? `${appliedCoupon.value}%`
                      : formatCurrency(appliedCoupon.value)}
                    )
                  </span>
                  <button
                    type="button"
                    onClick={() => setAppliedCoupon(null)}
                    className="text-[11px] font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Coupon code"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs uppercase text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs font-semibold text-[var(--admin-text)] hover:border-[var(--admin-ember)]"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <select
                      value={manualDiscountMode}
                      onChange={(e) =>
                        setManualDiscountMode(e.target.value === "percent" ? "percent" : "flat")
                      }
                      aria-label="Manual discount type"
                      className="h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-xs text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                    >
                      <option value="flat">Rs.</option>
                      <option value="percent">%</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={manualDiscountMode === "percent" ? 100 : subtotal || 100000}
                      value={manualDiscountValue}
                      onChange={(e) => setManualDiscountValue(e.target.value)}
                      placeholder="Manual disc."
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-xs tabular-nums text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
                  <span>Tax %</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={taxRateOverride}
                    onChange={(e) => setTaxRateOverride(e.target.value)}
                    className="h-7 w-16 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-right text-xs tabular-nums text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </label>
                {orderType === "DELIVERY" && (
                  <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--admin-text-muted)]">
                    <span>Delivery Rs.</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={deliveryFeeOverride}
                      onChange={(e) => setDeliveryFeeOverride(e.target.value)}
                      className="h-7 w-20 rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-right text-xs tabular-nums text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_METHODS.map((pm) => {
                  const Icon = pm.icon;
                  const active = paymentMethod === pm.id;
                  return (
                    <motion.button
                      key={pm.id}
                      type="button"
                      whileHover={active ? undefined : { y: -1 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setPaymentMethod(pm.id);
                        setPaymentStatus(pm.id === "cod" ? "UNPAID" : "PAID");
                      }}
                      className={cn(
                        "relative inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors",
                        active
                          ? "border-transparent text-[var(--admin-ember)]"
                          : "border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)]/50 hover:text-[var(--admin-text)]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="pos-payment-pill"
                          transition={{ type: "spring", stiffness: 440, damping: 32 }}
                          className="pointer-events-none absolute inset-0 rounded-lg border border-[var(--admin-ember)] bg-[var(--admin-ember-soft)] shadow-[0_0_0_1px_var(--admin-ember-soft)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1">
                        <Icon className="h-3 w-3" />
                        {pm.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--admin-text-muted)]">
                  Payment Status
                  <select
                    value={paymentStatus}
                    onChange={(e) =>
                      setPaymentStatus(e.target.value === "UNPAID" ? "UNPAID" : "PAID")
                    }
                    className="h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 text-xs font-medium text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  >
                    <option value="PAID">Paid</option>
                    <option value="UNPAID">Unpaid</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--admin-text-muted)]">
                  Order Status
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as PosInitialStatus)}
                    className="h-8 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 text-xs font-medium text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  >
                    <option value="CONFIRMED">Confirmed (Kitchen)</option>
                    <option value="PREPARING">Preparing</option>
                    <option value="DELIVERED">Completed / Served</option>
                  </select>
                </label>
              </div>

              {paymentMethod === "cash" && (
                <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--admin-text-muted)]">
                      Cash Tendered
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      placeholder={String(grandTotal)}
                      className="h-8 w-28 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 text-right text-xs font-semibold tabular-nums text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Exact", value: grandTotal },
                      { label: "500", value: 500 },
                      { label: "1,000", value: 1000 },
                      { label: "2,000", value: 2000 },
                      { label: "5,000", value: 5000 },
                    ].map((preset) => {
                      const active = cashTendered === String(preset.value) && cashTendered !== "";
                      return (
                        <motion.button
                          key={preset.label}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => setCashTendered(String(preset.value))}
                          className={cn(
                            "rounded-md border px-2 py-1 text-[10px] font-semibold tabular-nums transition-colors",
                            active
                              ? "border-[var(--admin-ember)] bg-[var(--admin-ember-soft)] text-[var(--admin-ember)] shadow-[0_0_0_1px_var(--admin-ember-soft)]"
                              : "border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)] hover:text-[var(--admin-text)]"
                          )}
                        >
                          {preset.label}
                        </motion.button>
                      );
                    })}
                  </div>
                  {cashTendered.trim() !== "" && (
                    <div className="flex items-center justify-between border-t border-[var(--admin-border)] pt-1.5 text-xs">
                      <span className="text-[var(--admin-text-muted)]">
                        {cashTenderedNum >= grandTotal ? "Change Due" : "Short by"}
                      </span>
                      <span
                        className={cn(
                          "font-bold tabular-nums",
                          cashTenderedNum >= grandTotal
                            ? "text-[var(--admin-basil)]"
                            : "text-[var(--admin-crust)]"
                        )}
                      >
                        {formatCurrency(Math.abs(cashTenderedNum - grandTotal))}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1 border-t border-[var(--admin-border)] pt-3 text-xs">
              <div className="flex justify-between text-[var(--admin-text-muted)]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[var(--admin-basil)]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Tax ({effectiveTaxRate}%)</span>
                  <span className="tabular-nums">{formatCurrency(taxAmount)}</span>
                </div>
              )}
              {deliveryFee > 0 && (
                <div className="flex justify-between text-[var(--admin-text-muted)]">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums">{formatCurrency(deliveryFee)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[var(--admin-border)] pt-2 text-base font-bold text-[var(--admin-text)]">
                <span>Grand Total</span>
                <span className="tabular-nums text-[var(--admin-ember)]">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              whileHover={submitting || cart.length === 0 ? undefined : { y: -1 }}
              whileTap={submitting || cart.length === 0 ? undefined : { scale: 0.98 }}
              onClick={handleGenerateBill}
              disabled={submitting || cart.length === 0}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--admin-ember)] px-4 text-sm font-bold text-white transition-[opacity,box-shadow] hover:opacity-95 hover:shadow-[0_10px_24px_-8px_rgba(255,107,53,0.75)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              {submitting ? "Generating Bill…" : "Generate & Print Bill"}
            </motion.button>
          </div>
        </div>
      </div>

      {/* Recent POS Bills */}
      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--admin-text)]">Recent POS Bills</h2>
            <p className="text-xs text-[var(--admin-text-muted)]">
              Reprint customer receipts or kitchen order tickets (KOT) anytime.
            </p>
          </div>
        </div>
        {recentPosOrders.length === 0 ? (
          <p className="py-4 text-xs text-[var(--admin-text-muted)]">
            No POS bills generated yet. Your saved bills will appear here for quick reprinting.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--admin-border)] text-[var(--admin-text-muted)]">
                  <th className="pb-2.5 pr-4 font-medium">Bill #</th>
                  <th className="pb-2.5 pr-4 font-medium">Type</th>
                  <th className="pb-2.5 pr-4 font-medium">Customer</th>
                  <th className="pb-2.5 pr-4 font-medium">Payment</th>
                  <th className="pb-2.5 pr-4 text-right font-medium">Total</th>
                  <th className="pb-2.5 text-right font-medium">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {recentPosOrders.map((ord) => (
                  <tr key={ord.id} className="transition-colors hover:bg-[var(--admin-surface-2)]">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--admin-text)]">
                      {ord.orderNumber}
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--admin-text-muted)]">
                      {ord.type === "DINE_IN"
                        ? ord.tableNumber
                          ? `Dine-In (T${ord.tableNumber})`
                          : "Dine-In"
                        : ord.type === "PICKUP"
                        ? "Takeaway"
                        : "Delivery"}
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--admin-text)]">
                      {ord.guestName || "Walk-In"}
                    </td>
                    <td className="py-2.5 pr-4 uppercase text-[var(--admin-text-muted)]">
                      {ord.paymentMethod} ·{" "}
                      <span
                        className={
                          ord.paymentStatus === "PAID"
                            ? "text-[var(--admin-basil)] font-semibold"
                            : "text-[var(--admin-semolina)] font-semibold"
                        }
                      >
                        {ord.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-[var(--admin-text)]">
                      {formatCurrency(ord.totalAmount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewMode("customer");
                            setPreviewOrder(ord);
                          }}
                          className="admin-pressable inline-flex items-center gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--admin-text)] hover:border-[var(--admin-ember)] hover:text-[var(--admin-ember)]"
                        >
                          <ReceiptText className="h-3 w-3" />
                          Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewMode("kot");
                            setPreviewOrder(ord);
                          }}
                          className="admin-pressable inline-flex items-center gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--admin-text)] hover:border-[var(--admin-ember)] hover:text-[var(--admin-ember)]"
                        >
                          <ChefHat className="h-3 w-3" />
                          KOT
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Size & Add-on Picker Modal */}
      <AnimatePresence>
        {pickingItem && (
          <motion.div
            key="pos-picker-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Customize ${pickingItem.name}`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[var(--admin-text)]">
                    {pickingItem.name}
                  </h3>
                  <p className="text-xs text-[var(--admin-text-muted)]">
                    Base price {formatCurrency(pickingItem.basePrice)}
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setPickingItem(null)}
                  className="rounded-lg p-1.5 text-[var(--admin-text-muted)] transition-colors hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              {pickingItem.sizes && pickingItem.sizes.length > 0 && (
                <div className="mb-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--admin-text-muted)]">
                    Select Size
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {pickingItem.sizes.map((size) => {
                      const active = selectedSizeId === size.id;
                      return (
                        <motion.button
                          key={size.id}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setSelectedSizeId(size.id)}
                          className={cn(
                            "flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-medium transition-all duration-150",
                            active
                              ? "admin-selected-ring bg-[var(--admin-ember-soft)] text-[var(--admin-text)]"
                              : "border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)]/50 hover:text-[var(--admin-text)]"
                          )}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {active && <Check className="h-3.5 w-3.5 text-[var(--admin-ember)]" />}
                            {size.label}
                          </span>
                          <span className="tabular-nums font-semibold">
                            {Number(size.priceAddon) > 0
                              ? `+${formatCurrency(Number(size.priceAddon))}`
                              : "Base"}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {pickingItem.addons && pickingItem.addons.length > 0 && (
                <div className="mb-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--admin-text-muted)]">
                    Add-ons
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {pickingItem.addons.map((addon) => {
                      const checked = selectedAddonIds.includes(addon.id);
                      const price = getAddonPrice(addon);
                      return (
                        <motion.label
                          key={addon.id}
                          whileHover={{ x: 2 }}
                          whileTap={{ scale: 0.985 }}
                          className={cn(
                            "flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all duration-150",
                            checked
                              ? "admin-selected-ring bg-[var(--admin-ember-soft)] text-[var(--admin-text)]"
                              : "border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:border-[var(--admin-ember)]/50 hover:text-[var(--admin-text)]"
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedAddonIds((prev) =>
                                  e.target.checked
                                    ? [...prev, addon.id]
                                    : prev.filter((id) => id !== addon.id)
                                );
                              }}
                              className="accent-[var(--admin-ember)]"
                            />
                            {addon.label}
                          </span>
                          <span className="tabular-nums font-semibold">
                            +{formatCurrency(price)}
                          </span>
                        </motion.label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-[var(--admin-border)] pt-4">
                <div className="flex items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setPickerQty((q) => Math.max(1, q - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text)] transition-colors hover:border-[var(--admin-ember)]/60 hover:bg-[var(--admin-surface-hover)]"
                  >
                    <Minus className="h-4 w-4" />
                  </motion.button>
                  <span className="w-8 text-center text-sm font-bold tabular-nums text-[var(--admin-text)]">
                    {pickerQty}
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => setPickerQty((q) => Math.min(99, q + 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text)] transition-colors hover:border-[var(--admin-ember)]/60 hover:bg-[var(--admin-surface-hover)]"
                  >
                    <Plus className="h-4 w-4" />
                  </motion.button>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={confirmPicker}
                  className="flex-1 rounded-xl bg-[var(--admin-ember)] px-4 py-2.5 text-sm font-semibold text-white transition-[opacity,box-shadow] hover:opacity-95 hover:shadow-[0_8px_20px_-6px_rgba(255,107,53,0.7)]"
                >
                  Add to Bill
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ThermalReceiptModal
        key={previewOrder ? `${previewOrder.id}-${previewMode}` : "closed"}
        open={Boolean(previewOrder)}
        order={previewOrder}
        settings={settings}
        initialMode={previewMode}
        onClose={() => setPreviewOrder(null)}
        onNewOrder={resetBill}
      />
    </div>
  );
}
