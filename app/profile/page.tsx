"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  MapPin,
  Package,
  Plus,
  Star,
  Trash2,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import ProfileCard from "@/components/profile/profile-card";
import EditProfileForm from "@/components/profile/edit-profile-form";
import ChangePasswordForm from "@/components/profile/Chang-pass";
import LogoutButton from "@/components/profile/LogoutButton";
import { getToken } from "@/lib/auth/auth-storage";

type Tab = "profile" | "orders" | "addresses" | "reservations";

interface AddressItem {
  id: string;
  label: string;
  street: string;
  area: string;
  city: string;
  isDefault: boolean;
}

interface OrderItem {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number | string;
  createdAt: string;
  paymentMethod: string;
  items: {
    id: string;
    quantity: number;
    menuItem?: { name: string };
    size?: { label: string } | null;
  }[];
}

interface ReservationItem {
  id: string;
  name: string;
  phone: string;
  date: string;
  time: string;
  partySize: number;
  status: string;
  note?: string | null;
}

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  CONFIRMED: "bg-blue-100 text-blue-700",
  PREPARING: "bg-orange-100 text-orange-700",
  ON_THE_WAY: "bg-indigo-100 text-indigo-700",
  DELIVERED: "bg-green-100 text-green-700",
  COMPLETED: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
};

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  createdAt: string;
  totalOrders: number;
}

export default function ProfilePage() {
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("profile");

  // Orders
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  // Addresses
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    street: "",
    area: "",
    city: "Sukkur",
    isDefault: false,
  });
  const [addrMsg, setAddrMsg] = useState("");
  const [addrErr, setAddrErr] = useState("");

  // Reservations
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [actionNotice, setActionNotice] = useState("");

  const loadOrders = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setOrders(json.data.items ?? []);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadAddresses = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    const res = await fetch("/api/addresses", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (json.success) setAddresses(json.data ?? []);
  }, []);

  const loadReservations = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    const res = await fetch("/api/reservations", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (json.success) setReservations(json.data ?? []);
  }, []);

  useEffect(() => {
    async function loadProfile() {
      try {
        const token = getToken();
        if (!token) return;
        const res = await fetch("/api/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (json.success) {
          setUser({
            ...json.data,
            phone: json.data.phone ?? undefined,
          });
          loadOrders();
          loadAddresses();
          loadReservations();
        }
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [loadOrders, loadAddresses, loadReservations]);

  async function handleCancelOrder(orderId: string) {
    const token = getToken();
    if (!token) return;
    setActionNotice("");
    const res = await fetch(`/api/orders/${orderId}/cancel`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (res.ok) {
      setActionNotice("Order cancelled.");
      loadOrders();
    } else {
      setActionNotice(json.message || "Could not cancel order.");
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setAddrErr("");
    setAddrMsg("");
    const token = getToken();
    if (!token) return;
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(addrForm),
    });
    const json = await res.json();
    if (!res.ok) {
      setAddrErr(json.message || "Check street (min 5 chars) and area.");
    } else {
      setAddrMsg("Address saved!");
      setAddrForm({ label: "Home", street: "", area: "", city: "Sukkur", isDefault: false });
      loadAddresses();
    }
  }

  async function handleSetDefaultAddress(id: string) {
    const token = getToken();
    if (!token) return;
    await fetch(`/api/addresses/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isDefault: true }),
    });
    loadAddresses();
  }

  async function handleDeleteAddress(id: string) {
    const token = getToken();
    if (!token) return;
    await fetch(`/api/addresses/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadAddresses();
  }

  async function handleCancelReservation(id: string) {
    const token = getToken();
    if (!token) return;
    const res = await fetch(`/api/reservations/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (res.ok) {
      setActionNotice("Reservation cancelled.");
      loadReservations();
    } else {
      setActionNotice(json.message || "Unable to cancel reservation.");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-red-200 border-t-red-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl shadow-lg p-10 text-center max-w-md">
          <div className="text-6xl mb-5">🔒</div>
          <h2 className="text-3xl font-black mb-3">Login Required</h2>
          <p className="text-gray-500 mb-8">Please login to access your profile.</p>
          <Link
            href="/login"
            className="inline-block bg-red-500 hover:bg-red-600 text-white px-8 py-3 rounded-xl font-bold transition"
          >
            Login
          </Link>
        </div>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: "profile", label: "Profile & Security", icon: UserIcon },
    { id: "orders", label: "My Orders", icon: Package, count: orders.length },
    { id: "addresses", label: "Saved Addresses", icon: MapPin, count: addresses.length },
    { id: "reservations", label: "Reservations", icon: CalendarClock, count: reservations.length },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-28">
      <div className="max-w-5xl mx-auto px-4">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-black text-gray-900">My Account</h1>
            <p className="text-gray-500 mt-2 text-base">
              Manage your profile, orders, delivery addresses, and table bookings
            </p>
          </div>
          {["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(user.role) && (
            <Link
              href="/admin/dashboard"
              className="inline-flex items-center gap-2 bg-gray-900 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-gray-800 whitespace-nowrap"
            >
              Open Admin Dashboard
            </Link>
          )}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setActionNotice("");
                }}
                className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-xl text-sm font-bold transition ${
                  active
                    ? "bg-red-500 text-white shadow-md shadow-red-500/25"
                    : "bg-white text-gray-600 border border-gray-200 hover:border-red-200 hover:text-red-500"
                }`}
              >
                <Icon size={16} />
                {t.label}
                {typeof t.count === "number" && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {actionNotice && (
          <div className="mb-6 rounded-2xl bg-white border border-gray-200 px-4 py-3 text-sm font-medium text-gray-800">
            {actionNotice}
          </div>
        )}

        {tab === "profile" && (
          <div className="space-y-8">
            <ProfileCard user={user} />
            <EditProfileForm
              user={user}
              onUpdated={(updatedUser) => setUser({ ...user, ...updatedUser })}
            />
            <ChangePasswordForm />
            <LogoutButton />
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-4">
            {ordersLoading ? (
              <div className="bg-white rounded-3xl p-8 text-center text-gray-400">
                Loading your orders…
              </div>
            ) : orders.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-100">
                <Package size={36} className="mx-auto text-gray-300 mb-3" />
                <h3 className="text-lg font-bold text-gray-900">No orders yet</h3>
                <p className="text-sm text-gray-400 mt-1 mb-5">
                  Place your first order from our freshly baked pizza menu.
                </p>
                <Link
                  href="/menu"
                  className="inline-block bg-red-500 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-red-600"
                >
                  Browse Menu
                </Link>
              </div>
            ) : (
              orders.map((ord) => {
                const canCancel = ["PENDING", "CONFIRMED", "PREPARING"].includes(ord.status);
                return (
                  <div
                    key={ord.id}
                    className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-gray-400">
                          {new Date(ord.createdAt).toLocaleString()}
                        </p>
                        <p className="text-lg font-black text-gray-900">
                          Order #{ord.orderNumber}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            STATUS_BADGE[ord.status] ?? "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {ord.status.replace(/_/g, " ")}
                        </span>
                        <span className="font-black text-lg text-red-500 tabular-nums">
                          Rs. {Number(ord.totalAmount).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-3 space-y-1">
                      {ord.items.map((it) => (
                        <p key={it.id} className="text-sm text-gray-600">
                          <span className="font-bold text-gray-900">{it.quantity}×</span>{" "}
                          {it.menuItem?.name ?? "Item"}{" "}
                          {it.size?.label ? `(${it.size.label})` : ""}
                        </p>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        href={`/track?order=${ord.orderNumber}`}
                        className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-bold transition"
                      >
                        Track Order
                      </Link>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(ord.id)}
                          className="inline-flex items-center gap-1 border border-red-200 text-red-600 hover:bg-red-50 px-4 py-2 rounded-xl text-xs font-bold transition"
                        >
                          <XCircle size={14} /> Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "addresses" && (
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-3">
              {addresses.length === 0 ? (
                <div className="bg-white rounded-3xl p-8 text-center border border-gray-100">
                  <MapPin size={32} className="mx-auto text-gray-300 mb-2" />
                  <p className="font-bold text-gray-900">No saved addresses yet</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Save your home or office address for faster checkout.
                  </p>
                </div>
              ) : (
                addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 text-green-700 px-2.5 py-0.5 text-xs font-bold">
                            <CheckCircle2 size={11} /> Default
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {addr.street}, {addr.area}, {addr.city}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="text-xs font-bold text-red-500 hover:underline whitespace-nowrap"
                        >
                          <Star size={13} className="inline mr-1" />
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50"
                        title="Delete address"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-4 h-fit"
            >
              <h3 className="font-black text-gray-900 text-lg flex items-center gap-2">
                <Plus size={18} className="text-red-500" /> Add Address
              </h3>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Label</label>
                <input
                  type="text"
                  required
                  value={addrForm.label}
                  onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                  placeholder="Home / Office"
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">
                  Street / House No.
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={addrForm.street}
                  onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                  placeholder="House 14, Street 3"
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">Area</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={addrForm.area}
                    onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                    placeholder="Military Road"
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 block mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-gray-600">
                <input
                  type="checkbox"
                  checked={addrForm.isDefault}
                  onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                  className="accent-red-500"
                />
                Set as default delivery address
              </label>

              {addrErr && <p className="text-xs text-red-500">{addrErr}</p>}
              {addrMsg && <p className="text-xs text-green-600 font-semibold">{addrMsg}</p>}

              <button
                type="submit"
                className="w-full bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl text-sm font-bold transition"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === "reservations" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Link
                href="/reservations"
                className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition"
              >
                <Plus size={16} /> Book a Table
              </Link>
            </div>

            {reservations.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-100">
                <CalendarClock size={36} className="mx-auto text-gray-300 mb-3" />
                <h3 className="text-lg font-bold text-gray-900">No table reservations</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Reserve a table at Pizza Town Military Road, Sukkur anytime.
                </p>
              </div>
            ) : (
              reservations.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">
                        {new Date(r.date).toLocaleDateString()} at {r.time}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          STATUS_BADGE[r.status] ?? "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Party of {r.partySize} · {r.phone}
                    </p>
                    {r.note && <p className="text-xs text-gray-400 mt-1">Note: {r.note}</p>}
                  </div>
                  {r.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => handleCancelReservation(r.id)}
                      className="text-xs font-bold text-red-600 border border-red-200 hover:bg-red-50 px-3.5 py-2 rounded-xl"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}