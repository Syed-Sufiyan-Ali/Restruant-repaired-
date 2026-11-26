"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  Phone,
  User,
  CreditCard,
  Smartphone,
  Banknote,
  ChevronRight,
  ShoppingBag,
  Tag,
  ArrowLeft,
  Store,
  Truck,
} from "lucide-react";
import { getToken } from "@/lib/auth/auth-storage";
import { useAuth } from "@/lib/auth/useAuth";
import { useCartStore } from "@/store/cartStore";
import { useCart } from "@/lib/cart/cart-context";

type PM = "cod" | "jazzcash" | "easypaisa";

const payOpts = [
  {
    id: "cod" as PM,
    label: "Cash on Delivery",
    desc: "Pay when your order arrives",
    icon: Banknote,
    color: "text-green-600",
    bg: "bg-green-50",
    border: "border-green-200",
  },
  {
    id: "jazzcash" as PM,
    label: "JazzCash",
    desc: "Pay via JazzCash mobile wallet",
    icon: Smartphone,
    color: "text-red-600",
    bg: "bg-red-50",
    border: "border-red-200",
  },
  {
    id: "easypaisa" as PM,
    label: "EasyPaisa",
    desc: "Pay via EasyPaisa mobile account",
    icon: Smartphone,
    color: "text-green-700",
    bg: "bg-green-50",
    border: "border-green-200",
  },
];

interface SavedAddress {
  id: string;
  label: string;
  street: string;
  area: string;
  city: string;
  isDefault: boolean;
}

interface ValidatedCoupon {
  code: string;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minOrderAmount: number;
}

interface CheckoutAddon {
  price?: number | string;
  addon?: { price: number | string };
}

interface CheckoutLineItem {
  id: string;
  image?: string;
  name?: string;
  quantity: number;
  totalPrice?: number;
  size?: { label?: string; priceAddon?: number | string } | string | null;
  menuItem?: {
    name?: string;
    basePrice?: number | string;
    images?: { url: string }[];
  };
  addons?: CheckoutAddon[];
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, refreshCart } = useCart();
  const { items: guestItems, totalPrice, clearCart } = useCartStore();

  const items = (cart?.items ?? guestItems) as CheckoutLineItem[];
  const subtotal = cart?.subtotal ?? totalPrice();
  const deliveryFee = cart?.deliveryFee ?? 0;

  const [orderType, setOrderType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  const [form, setForm] = useState<{
    name?: string;
    phone?: string;
    address: string;
    note: string;
  }>({ address: "", note: "" });
  const resolvedName = form.name ?? user?.name ?? "";
  const resolvedPhone = form.phone ?? user?.phone ?? "";

  const [payment, setPayment] = useState<PM>("cod");
  const [promoCode, setPromoCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<ValidatedCoupon | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!user) return;
    const token = getToken();
    if (!token) return;
    let active = true;
    fetch("/api/addresses", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setSavedAddresses(json.data);
          const def = json.data.find((a: SavedAddress) => a.isDefault) ?? json.data[0];
          if (def) setSelectedAddressId(def.id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const effectiveDeliveryFee = orderType === "PICKUP" ? 0 : deliveryFee;
  const discount = appliedCoupon
    ? appliedCoupon.type === "PERCENTAGE"
      ? Math.round((subtotal * Number(appliedCoupon.value)) / 100)
      : Math.min(Number(appliedCoupon.value), subtotal)
    : 0;
  const finalTotal = Math.max(0, subtotal + effectiveDeliveryFee - discount);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: "" }));
  };

  const applyPromo = async () => {
    if (!promoCode.trim()) return;
    setPromoLoading(true);
    setPromoError("");
    try {
      const res = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setPromoError(json.message || "Invalid or expired promo code.");
        return;
      }
      const c: ValidatedCoupon = {
        code: json.data.code,
        type: json.data.type,
        value: Number(json.data.value),
        minOrderAmount: Number(json.data.minOrderAmount ?? 0),
      };
      if (subtotal < c.minOrderAmount) {
        setAppliedCoupon(null);
        setPromoError(
          `Minimum order of Rs. ${c.minOrderAmount.toLocaleString()} required for ${c.code}.`
        );
        return;
      }
      setAppliedCoupon(c);
      setPromoError("");
    } catch {
      setPromoError("Unable to validate coupon right now.");
    } finally {
      setPromoLoading(false);
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!resolvedName.trim() || resolvedName.trim().length < 2) {
      errs.name = "Full name is required (min 2 characters).";
    }
    const cleanPhone = resolvedPhone.replace(/[\s-]/g, "");
    if (!/^(\+92|0)[0-9]{10}$/.test(cleanPhone)) {
      errs.phone = "Enter a valid phone number (e.g. 03315633133).";
    }
    if (orderType === "DELIVERY" && !selectedAddressId && form.address.trim().length < 5) {
      errs.address = "Delivery address is required (min 5 characters).";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const placeOrderHandler = async () => {
    if (!validate()) return;
    setPlacing(true);
    setSubmitError("");

    const token = getToken();
    const endpoint = token ? "/api/orders" : "/api/guest-orders";
    const cleanPhone = resolvedPhone.replace(/[\s-]/g, "");

    const pickedAddress = savedAddresses.find((a) => a.id === selectedAddressId);
    const resolvedGuestAddress =
      orderType === "PICKUP"
        ? "Pickup at Pizza Town, Military Road, Sukkur"
        : pickedAddress
        ? `${pickedAddress.street}, ${pickedAddress.area}, ${pickedAddress.city}`
        : form.address.trim();

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          guestName: resolvedName.trim(),
          guestPhone: cleanPhone,
          guestAddress: resolvedGuestAddress,
          ...(selectedAddressId && orderType === "DELIVERY" && token
            ? { addressId: selectedAddressId }
            : {}),
          type: orderType,
          paymentMethod: payment,
          couponCode: appliedCoupon?.code,
          note: form.note.trim() || undefined,
          ...(token ? {} : { items }),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.message || "Failed to place order. Please review your details.");
        setPlacing(false);
        return;
      }

      clearCart();
      await refreshCart();
      setPlacing(false);
      router.push(`/track?order=${json.data.orderNumber}`);
    } catch {
      setSubmitError("Network error while placing order. Please try again.");
      setPlacing(false);
    }
  };

  if (items.length === 0)
    return (
      <div className="min-h-screen bg-gray-50 pt-28 flex items-center justify-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center px-4">
          <div className="text-7xl mb-5">🛒</div>
          <h2 className="text-2xl font-black text-gray-900 mb-3">Your cart is empty</h2>
          <p className="text-gray-400 mb-8">Add some delicious items before checking out.</p>
          <Link href="/menu">
            <button className="bg-red-500 text-white px-8 py-4 rounded-2xl font-bold hover:bg-red-600 transition-colors inline-flex items-center gap-2">
              <ArrowLeft size={18} />
              Browse Menu
            </button>
          </Link>
        </motion.div>
      </div>
    );

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <Link href="/menu" className="text-gray-400 hover:text-gray-600 text-sm flex items-center gap-1 mb-4 w-fit transition-colors">
            <ArrowLeft size={16} /> Back to Menu
          </Link>
          <h1 className="text-3xl font-black text-gray-900">Checkout</h1>
          <p className="text-gray-400 mt-1">Complete your order below</p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3 space-y-6">
            {/* Order Type */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <h2 className="font-bold text-gray-900 text-lg mb-4">Fulfillment Method</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setOrderType("DELIVERY")}
                  className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition ${
                    orderType === "DELIVERY"
                      ? "border-red-500 bg-red-50"
                      : "border-gray-100 bg-gray-50 hover:border-gray-200"
                  }`}
                >
                  <Truck size={20} className={orderType === "DELIVERY" ? "text-red-500" : "text-gray-400"} />
                  <div>
                    <p className="font-bold text-sm text-gray-900">Home Delivery</p>
                    <p className="text-xs text-gray-400">30–45 mins across Sukkur</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("PICKUP")}
                  className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition ${
                    orderType === "PICKUP"
                      ? "border-red-500 bg-red-50"
                      : "border-gray-100 bg-gray-50 hover:border-gray-200"
                  }`}
                >
                  <Store size={20} className={orderType === "PICKUP" ? "text-red-500" : "text-gray-400"} />
                  <div>
                    <p className="font-bold text-sm text-gray-900">Self Pickup</p>
                    <p className="text-xs text-gray-400">Military Road branch</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Customer Details */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <h2 className="font-bold text-gray-900 text-lg mb-5 flex items-center gap-2">
                <MapPin size={20} className="text-red-500" />
                {orderType === "DELIVERY" ? "Delivery Details" : "Pickup Contact"}
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                    <User size={14} /> Full Name
                  </label>
                  <input
                    name="name"
                    value={resolvedName}
                    onChange={handleChange}
                    placeholder="e.g. Ahmed Khan"
                    className={`w-full border rounded-xl px-4 py-3 text-sm outline-none transition-all ${
                      errors.name ? "border-red-400 bg-red-50" : "border-gray-200 focus:border-red-400 focus:ring-2 focus:ring-red-100"
                    }`}
                  />
                  {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                    <Phone size={14} /> Phone Number
                  </label>
                  <input
                    name="phone"
                    value={resolvedPhone}
                    onChange={handleChange}
                    placeholder="e.g. 03315633133"
                    className={`w-full border rounded-xl px-4 py-3 text-sm outline-none transition-all ${
                      errors.phone ? "border-red-400 bg-red-50" : "border-gray-200 focus:border-red-400 focus:ring-2 focus:ring-red-100"
                    }`}
                  />
                  {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
                </div>

                {orderType === "DELIVERY" && savedAddresses.length > 0 && (
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-2 block">
                      Saved Addresses
                    </label>
                    <div className="grid sm:grid-cols-2 gap-2.5 mb-2">
                      {savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`p-3 rounded-xl border text-left text-xs transition ${
                            selectedAddressId === addr.id
                              ? "border-red-500 bg-red-50"
                              : "border-gray-200 hover:border-red-200"
                          }`}
                        >
                          <p className="font-bold text-gray-900">{addr.label}</p>
                          <p className="text-gray-500 mt-0.5 truncate">
                            {addr.street}, {addr.area}
                          </p>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setSelectedAddressId("")}
                        className={`p-3 rounded-xl border text-left text-xs transition ${
                          selectedAddressId === ""
                            ? "border-red-500 bg-red-50 font-bold text-red-600"
                            : "border-gray-200 text-gray-600 hover:border-red-200"
                        }`}
                      >
                        + Use a different address
                      </button>
                    </div>
                  </div>
                )}

                {orderType === "DELIVERY" && !selectedAddressId && (
                  <div>
                    <label className="text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                      <MapPin size={14} /> Delivery Address
                    </label>
                    <textarea
                      name="address"
                      value={form.address}
                      onChange={handleChange}
                      placeholder="House no., Street, Area, Sukkur"
                      rows={3}
                      className={`w-full border rounded-xl px-4 py-3 text-sm outline-none transition-all resize-none ${
                        errors.address ? "border-red-400 bg-red-50" : "border-gray-200 focus:border-red-400 focus:ring-2 focus:ring-red-100"
                      }`}
                    />
                    {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address}</p>}
                  </div>
                )}

                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-1.5 block">
                    Order Note (optional)
                  </label>
                  <input
                    name="note"
                    value={form.note}
                    onChange={handleChange}
                    placeholder="e.g. Extra spicy, ring doorbell..."
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                  />
                </div>
              </div>
            </motion.div>

            {/* Payment Method */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <h2 className="font-bold text-gray-900 text-lg mb-5 flex items-center gap-2">
                <CreditCard size={20} className="text-red-500" />
                Payment Method
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {payOpts.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPayment(opt.id)}
                    className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all ${
                      payment === opt.id ? `${opt.border} ${opt.bg}` : "border-gray-100 hover:border-gray-200 bg-gray-50"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        payment === opt.id ? opt.bg : "bg-white"
                      } border ${payment === opt.id ? opt.border : "border-gray-200"}`}
                    >
                      <opt.icon size={18} className={payment === opt.id ? opt.color : "text-gray-400"} />
                    </div>
                    <div>
                      <p className={`font-bold text-sm ${payment === opt.id ? "text-gray-900" : "text-gray-700"}`}>
                        {opt.label}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{opt.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
              {(payment === "jazzcash" || payment === "easypaisa") && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-4 bg-yellow-50 border border-yellow-200 rounded-2xl p-4">
                  <p className="text-yellow-800 text-sm font-semibold mb-1">📱 Mobile Payment Instructions</p>
                  <p className="text-yellow-700 text-xs">
                    Send payment to: <strong>0331-5633133</strong> ({payment === "jazzcash" ? "JazzCash" : "EasyPaisa"})
                    <br />
                    Account Name: <strong>Pizza Town Sukkur</strong>
                    <br />
                    Send screenshot to WhatsApp after payment.
                  </p>
                </motion.div>
              )}
            </motion.div>
          </div>

          <div className="lg:col-span-2">
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 sticky top-24">
              <h2 className="font-bold text-gray-900 text-lg mb-5 flex items-center gap-2">
                <ShoppingBag size={20} className="text-red-500" />
                Order Summary
              </h2>
              <div className="space-y-3 mb-5 max-h-56 overflow-y-auto pr-1">
                {items.map((item) => {
                  const image = item.image ?? item.menuItem?.images?.[0]?.url ?? "/placeholder.png";
                  const name = item.name ?? item.menuItem?.name ?? "Item";
                  const size =
                    (typeof item.size === "string" ? item.size : item.size?.label) ?? "Standard";
                  const sizeAddon = typeof item.size === "object" ? item.size?.priceAddon : 0;
                  const price =
                    item.totalPrice ??
                    (Number(item.menuItem?.basePrice ?? 0) +
                      Number(sizeAddon ?? 0) +
                      (item.addons?.reduce(
                        (sum, a) => sum + Number(a.addon?.price ?? a.price ?? 0),
                        0
                      ) ?? 0)) *
                      item.quantity;

                  return (
                    <div key={item.id} className="flex gap-3">
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden flex-shrink-0">
                        <Image src={image} alt={name} fill className="object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 text-sm truncate">{name}</p>
                        <p className="text-xs text-gray-400">
                          {size} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-sm text-gray-900 whitespace-nowrap tabular-nums">
                        Rs. {price.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="h-px bg-gray-100 mb-4" />

              <div className="mb-4">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Tag size={12} />
                  Promo Code
                </label>
                <div className="flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(e) => {
                      setPromoCode(e.target.value.toUpperCase());
                      setPromoError("");
                    }}
                    placeholder="Enter coupon code"
                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm uppercase outline-none focus:border-red-400 transition-all"
                  />
                  <button
                    type="button"
                    onClick={applyPromo}
                    disabled={promoLoading}
                    className="bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-700 transition-colors disabled:opacity-60"
                  >
                    {promoLoading ? "..." : "Apply"}
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="text-green-600 text-xs mt-1 font-semibold">
                    ✓ Coupon {appliedCoupon.code} applied (
                    {appliedCoupon.type === "PERCENTAGE"
                      ? `${appliedCoupon.value}% off`
                      : `Rs. ${appliedCoupon.value} off`}
                    )
                  </p>
                )}
                {promoError && <p className="text-red-500 text-xs mt-1">{promoError}</p>}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span className="tabular-nums">Rs. {subtotal.toLocaleString()}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-green-600 font-semibold">
                    <span>Discount ({appliedCoupon?.code})</span>
                    <span className="tabular-nums">− Rs. {discount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-500">
                  <span>{orderType === "PICKUP" ? "Pickup" : "Delivery"}</span>
                  <span className="text-green-600 font-semibold tabular-nums">
                    {effectiveDeliveryFee === 0
                      ? "Free"
                      : `Rs. ${effectiveDeliveryFee.toLocaleString()}`}
                  </span>
                </div>
                <div className="h-px bg-gray-100 my-2" />
                <div className="flex justify-between font-black text-lg text-gray-900">
                  <span>Total</span>
                  <span className="text-red-500 tabular-nums">Rs. {finalTotal.toLocaleString()}</span>
                </div>
              </div>

              {submitError && (
                <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-600">
                  {submitError}
                </div>
              )}

              <button
                type="button"
                onClick={placeOrderHandler}
                disabled={placing}
                className="w-full mt-6 bg-gradient-to-r from-red-500 to-orange-500 text-white py-4 rounded-2xl font-black text-base hover:shadow-xl hover:shadow-red-500/30 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {placing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Placing Order...
                  </>
                ) : (
                  <>
                    Place Order
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
              <p className="text-center text-gray-400 text-xs mt-3">🔒 Your information is safe and secure</p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
