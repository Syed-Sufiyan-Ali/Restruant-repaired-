"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  CheckCircle2,
  ChefHat,
  Bike,
  Package,
  Phone,
  MessageCircle,
  ArrowRight,
  Clock,
  MapPin,
  Search,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { getToken } from "@/lib/auth/auth-storage";

interface TrackOrderItem {
  id: string;
  menuItem?: { name: string };
  name?: string;
  size?: { label: string } | string | null;
  quantity: number;
  totalPrice: number | string;
}

interface TrackOrder {
  id: string;
  orderNumber?: string;
  status: string;
  subtotal?: number | string;
  deliveryFee?: number | string;
  taxAmount?: number | string;
  totalAmount?: number | string;
  total?: number;
  estimatedTime: string;
  paymentMethod: string;
  address?: { addressLine1?: string; street?: string; area?: string; city?: string } | string | null;
  phone?: string | null;
  items: TrackOrderItem[];
}

const steps = [
  { key: "confirmed", label: "Order Confirmed", desc: "We've received your order!", icon: CheckCircle2 },
  { key: "preparing", label: "Preparing", desc: "Our chefs are cooking your food", icon: ChefHat },
  { key: "ontheway", label: "On the Way", desc: "Your rider is heading to you", icon: Bike },
  { key: "delivered", label: "Delivered", desc: "Enjoy your meal! Bon appétit 🎉", icon: Package },
];

const statusIndex: Record<string, number> = {
  pending: 0,
  confirmed: 0,
  preparing: 1,
  ontheway: 2,
  delivered: 3,
};

function TrackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") ?? "";

  const [lookupDraft, setLookupDraft] = useState<string | null>(null);
  const [lastOrderParam, setLastOrderParam] = useState(orderNumber);
  if (orderNumber !== lastOrderParam) {
    setLastOrderParam(orderNumber);
    setLookupDraft(null);
  }
  const lookupInput = lookupDraft ?? orderNumber;

  const [order, setOrder] = useState<TrackOrder | null>(null);
  const [fetchedFor, setFetchedFor] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);
  const [notFoundError, setNotFoundError] = useState("");

  const fetchOrderStatus = useCallback(async (targetOrder: string): Promise<{ order: TrackOrder | null; error: string }> => {
    try {
      const token = getToken();
      const endpoint = token
        ? `/api/orders/${encodeURIComponent(targetOrder)}`
        : `/api/guest-orders/${encodeURIComponent(targetOrder)}`;

      let res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok && token) {
        res = await fetch(`/api/guest-orders/${encodeURIComponent(targetOrder)}`);
      }

      const json = await res.json();
      if (json.success && json.data) {
        return { order: json.data, error: "" };
      }
      return {
        order: null,
        error: json.message || "We couldn't find an order with that number.",
      };
    } catch {
      return { order: null, error: "Unable to check order status right now." };
    }
  }, []);

  const loadOrder = useCallback(async () => {
    if (!orderNumber) return;
    setRefreshing(true);
    const result = await fetchOrderStatus(orderNumber);
    setOrder(result.order);
    setNotFoundError(result.error);
    setFetchedFor(orderNumber);
    setRefreshing(false);
  }, [orderNumber, fetchOrderStatus]);

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    fetchOrderStatus(orderNumber).then((result) => {
      if (!active) return;
      setOrder(result.order);
      setNotFoundError(result.error);
      setFetchedFor(orderNumber);
    });
    return () => {
      active = false;
    };
  }, [orderNumber, fetchOrderStatus]);

  useEffect(() => {
    if (!orderNumber || !order) return;
    const statusNorm = order.status.toLowerCase();
    if (statusNorm === "delivered" || statusNorm === "cancelled") return;
    const timer = setInterval(() => {
      fetchOrderStatus(orderNumber).then((result) => {
        setOrder(result.order);
        setNotFoundError(result.error);
        setFetchedFor(orderNumber);
      });
    }, 15000);
    return () => clearInterval(timer);
  }, [orderNumber, order, fetchOrderStatus]);

  const loading = refreshing || (Boolean(orderNumber) && fetchedFor !== orderNumber);

  function handleLookupSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = lookupInput.trim().replace(/^#/, "");
    if (!cleaned) return;
    setLookupDraft(null);
    router.push(`/track?order=${encodeURIComponent(cleaned)}`);
  }

  const normalizedStatus = (order?.status ?? "pending").toLowerCase().replace(/_/g, "");
  const isDelivered = normalizedStatus === "delivered";
  const isCancelled = normalizedStatus === "cancelled";
  const currentStep = statusIndex[normalizedStatus] ?? 0;

  const displayAddress =
    typeof order?.address === "string"
      ? order.address
      : order?.address?.addressLine1 ??
        (order?.address?.street
          ? `${order.address.street}, ${order.address.area ?? ""}, ${order.address.city ?? ""}`
          : "No address provided");

  const displayTotal = Number(order?.totalAmount ?? order?.total ?? 0);

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        {/* Order Lookup Bar */}
        <form
          onSubmit={handleLookupSubmit}
          className="bg-white rounded-2xl p-2.5 shadow-sm border border-gray-100 flex gap-2 mb-8"
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupDraft(e.target.value)}
              placeholder="Enter order number (e.g. PT12345678)"
              className="w-full pl-10 pr-3 py-2.5 text-sm outline-none text-gray-900"
            />
          </div>
          <button
            type="submit"
            className="bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition whitespace-nowrap"
          >
            Track
          </button>
        </form>

        {!orderNumber ? (
          <motion.div initial={false} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-3xl p-10 text-center border border-gray-100 shadow-sm">
            <div className="text-6xl mb-4">🛵</div>
            <h1 className="text-2xl font-black text-gray-900 mb-2">Track Your Pizza Town Order</h1>
            <p className="text-sm text-gray-500 mb-6">
              Enter your order number above to see real-time kitchen and rider updates.
            </p>
            <Link href="/menu">
              <button className="bg-red-500 text-white px-7 py-3.5 rounded-2xl font-bold hover:bg-red-600 transition-colors inline-flex items-center gap-2 text-sm">
                Browse Menu <ArrowRight size={16} />
              </button>
            </Link>
          </motion.div>
        ) : loading && !order ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
            <div className="w-10 h-10 border-4 border-red-200 border-t-red-500 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500">Checking order status…</p>
          </div>
        ) : !order ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-3xl p-10 text-center border border-gray-100 shadow-sm">
            <div className="text-6xl mb-4">🔍</div>
            <h2 className="text-2xl font-black text-gray-900 mb-2">Order Not Found</h2>
            <p className="text-sm text-gray-500 mb-6">{notFoundError || "Check your order number and try again."}</p>
            <Link href="/menu">
              <button className="bg-red-500 text-white px-7 py-3.5 rounded-2xl font-bold hover:bg-red-600 transition-colors inline-flex items-center gap-2 text-sm">
                Order Now <ArrowRight size={16} />
              </button>
            </Link>
          </motion.div>
        ) : (
          <>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
              {isCancelled ? (
                <>
                  <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                    <XCircle size={40} className="text-red-500" />
                  </div>
                  <h1 className="text-3xl font-black text-gray-900">Order Cancelled</h1>
                  <p className="text-gray-400 mt-2">This order has been cancelled.</p>
                </>
              ) : isDelivered ? (
                <>
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 15 }} className="text-7xl mb-4">
                    🎉
                  </motion.div>
                  <h1 className="text-3xl font-black text-gray-900">Order Delivered!</h1>
                  <p className="text-gray-400 mt-2">Hope you enjoyed your meal. Come back soon!</p>
                </>
              ) : (
                <>
                  <div className="relative w-20 h-20 mx-auto mb-4">
                    <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center">
                      <span className="text-4xl">🍕</span>
                    </div>
                    <span className="absolute -top-1 -right-1 w-6 h-6 bg-green-400 rounded-full border-2 border-white flex items-center justify-center">
                      <span className="w-2 h-2 bg-white rounded-full animate-ping" />
                    </span>
                  </div>
                  <h1 className="text-3xl font-black text-gray-900">Tracking Order</h1>
                  <p className="text-gray-400 mt-2">
                    {normalizedStatus === "pending"
                      ? "Received! Waiting for kitchen confirmation."
                      : "Your food is being prepared and delivered! 🛵"}
                  </p>
                </>
              )}
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-5">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-widest">Order ID</p>
                  <p className="font-black text-xl text-gray-900 mt-0.5">#{order.orderNumber ?? order.id}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-widest">Total</p>
                  <p className="font-black text-xl text-red-500 mt-0.5 tabular-nums">
                    Rs. {displayTotal.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-widest flex items-center gap-1">
                    <Clock size={10} /> Est. Delivery
                  </p>
                  <p className="font-bold text-gray-900 mt-0.5">{order.estimatedTime}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-widest">Payment</p>
                  <p className="font-bold text-gray-900 mt-0.5 capitalize">
                    {order.paymentMethod === "cod" ? "Cash on Delivery" : order.paymentMethod}
                  </p>
                </div>
              </div>
            </motion.div>

            {!isCancelled && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 mb-5">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-bold text-gray-900 text-lg">Order Status</h2>
                  <button
                    type="button"
                    onClick={loadOrder}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-red-500"
                  >
                    <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
                  </button>
                </div>
                <div className="space-y-0">
                  {steps.map((step, i) => {
                    const isDone = i < currentStep;
                    const isActive = i === currentStep;
                    const isPending = i > currentStep;
                    return (
                      <div key={step.key} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <motion.div
                            initial={false}
                            animate={{
                              backgroundColor: isDone || isActive ? "#EF4444" : "#F3F4F6",
                              scale: isActive ? 1.15 : 1,
                            }}
                            transition={{ duration: 0.4 }}
                            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 border-2 border-white shadow-sm"
                          >
                            {isDone ? (
                              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-white text-sm font-black">
                                ✓
                              </motion.span>
                            ) : (
                              <step.icon size={18} className={isActive ? "text-white" : "text-gray-400"} />
                            )}
                          </motion.div>
                          {i < steps.length - 1 && (
                            <div className="w-0.5 flex-1 my-1 relative overflow-hidden rounded-full bg-gray-100" style={{ minHeight: 32 }}>
                              <motion.div
                                initial={{ height: "0%" }}
                                animate={{ height: isDone ? "100%" : "0%" }}
                                transition={{ duration: 0.6, delay: 0.2 }}
                                className="absolute inset-x-0 top-0 bg-red-500 rounded-full"
                              />
                            </div>
                          )}
                        </div>
                        <div className="pb-6 flex-1">
                          <div className="flex items-center justify-between">
                            <p className={`font-bold text-sm ${isPending ? "text-gray-400" : "text-gray-900"}`}>{step.label}</p>
                            {isActive && (
                              <motion.span animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className="text-xs bg-red-100 text-red-600 font-bold px-2.5 py-1 rounded-full">
                                {normalizedStatus === "pending" && i === 0 ? "Pending" : "Live"}
                              </motion.span>
                            )}
                            {isDone && <span className="text-xs bg-green-100 text-green-600 font-bold px-2.5 py-1 rounded-full">Done</span>}
                          </div>
                          <p className={`text-xs mt-0.5 ${isPending ? "text-gray-300" : "text-gray-400"}`}>{step.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <MapPin size={18} className="text-red-500" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-semibold uppercase tracking-widest mb-1">Delivering To</p>
                  <p className="font-semibold text-gray-900 text-sm">{displayAddress}</p>
                  {order.phone && <p className="text-gray-400 text-xs mt-0.5">{order.phone}</p>}
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 mb-5">
              <h3 className="font-bold text-gray-900 mb-4">Items Ordered</h3>
              <div className="space-y-3">
                {order.items.map((item) => {
                  const sizeLabel = typeof item.size === "string" ? item.size : item.size?.label;
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 bg-red-100 text-red-600 text-xs font-black rounded-lg flex items-center justify-center">
                          {item.quantity}×
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{item.menuItem?.name ?? item.name}</p>
                          {sizeLabel && <p className="text-xs text-gray-400">{sizeLabel}</p>}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-gray-900 tabular-nums">
                        Rs. {Number(item.totalPrice).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="grid grid-cols-2 gap-3">
              <a href="tel:+923315633133" className="flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-700 py-3.5 rounded-2xl font-bold text-sm hover:border-red-300 hover:text-red-600 transition-colors shadow-sm">
                <Phone size={16} />
                Call Restaurant
              </a>
              <a
                href={`https://wa.me/923315633133?text=Hi! My order ID is %23${order.orderNumber ?? order.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 bg-green-500 text-white py-3.5 rounded-2xl font-bold text-sm hover:bg-green-600 transition-colors shadow-md shadow-green-500/30"
              >
                <MessageCircle size={16} />
                WhatsApp
              </a>
            </motion.div>

            {(isDelivered || isCancelled) && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-4">
                <Link href="/menu">
                  <button className="w-full bg-gradient-to-r from-red-500 to-orange-500 text-white py-4 rounded-2xl font-bold text-base hover:shadow-xl transition-all hover:scale-[1.02] flex items-center justify-center gap-2">
                    Order Again 🍕 <ArrowRight size={18} />
                  </button>
                </Link>
              </motion.div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 pt-28 flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-red-200 border-t-red-500 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400">Loading order details...</p>
          </div>
        </div>
      }
    >
      <TrackContent />
    </Suspense>
  );
}
