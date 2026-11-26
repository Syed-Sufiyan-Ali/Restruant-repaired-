"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Clock, MapPin, Users, Phone, CheckCircle2, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth/useAuth";
import { getToken } from "@/lib/auth/auth-storage";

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

const TIME_SLOTS = [
  "12:00", "13:00", "14:00", "15:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00", "23:00",
];

const STATUS_CLS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  CONFIRMED: "bg-green-100 text-green-700",
  COMPLETED: "bg-gray-100 text-gray-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export default function ReservationsPage() {
  const { user, loading: authLoading } = useAuth();
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("19:00");
  const [partySize, setPartySize] = useState(4);
  const [note, setNote] = useState("");

  const resolvedName = name ?? user?.name ?? "";
  const resolvedPhone = phone ?? user?.phone ?? "";

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [reservations, setReservations] = useState<ReservationItem[]>([]);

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
    if (!user) return;
    const token = getToken();
    if (!token) return;
    let active = true;
    fetch("/api/reservations", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success) setReservations(json.data ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    const token = getToken();
    if (!token) {
      setError("Please login to book a table.");
      return;
    }

    const cleanPhone = resolvedPhone.replace(/[\s-]/g, "");
    if (!/^(\+92|0)[0-9]{10}$/.test(cleanPhone)) {
      setError("Enter a valid Pakistani phone number (e.g. 03315633133).");
      return;
    }

    setSubmitting(true);
    try {
      const isoDate = new Date(`${date}T00:00:00.000Z`).toISOString();
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: resolvedName.trim(),
          phone: cleanPhone,
          date: isoDate,
          time,
          partySize: Number(partySize),
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "Could not complete reservation.");
      } else {
        setSuccess("Table reservation requested! Our team will confirm your booking shortly.");
        setNote("");
        loadReservations();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    const token = getToken();
    if (!token) return;
    const res = await fetch(`/api/reservations/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (res.ok) {
      loadReservations();
    } else {
      setError(json.message || "Could not cancel reservation.");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <span className="inline-block bg-red-100 text-red-600 text-xs font-bold px-3.5 py-1.5 rounded-full uppercase tracking-wider mb-3">
            Dine In · Military Road, Sukkur
          </span>
          <h1 className="text-4xl sm:text-5xl font-black text-gray-900">
            Reserve a Table
          </h1>
          <p className="text-gray-500 mt-2 max-w-xl mx-auto">
            Planning a family dinner, birthday, or hangout? Book your table ahead of time and skip the wait.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Form */}
          <div className="lg:col-span-3 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100">
            {!authLoading && !user ? (
              <div className="text-center py-8 space-y-4">
                <div className="text-5xl">🍽️</div>
                <h2 className="text-2xl font-black text-gray-900">
                  Sign in to reserve a table
                </h2>
                <p className="text-sm text-gray-500 max-w-sm mx-auto">
                  Login or create an account so you can manage and track your table booking.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Link
                    href="/login"
                    className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-xl text-sm font-bold transition"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="border border-gray-200 hover:border-red-300 text-gray-700 px-6 py-3 rounded-xl text-sm font-bold transition"
                  >
                    Register
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <h2 className="text-xl font-black text-gray-900">Booking Details</h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1.5 block">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={resolvedName}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                      <Phone size={12} /> Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={resolvedPhone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="03315633133"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                      <Calendar size={12} /> Date
                    </label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm outline-none focus:border-red-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                      <Clock size={12} /> Time
                    </label>
                    <select
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm outline-none focus:border-red-500 bg-white"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                      <Users size={12} /> Guests
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={partySize}
                      onChange={(e) => setPartySize(Number(e.target.value))}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-3 text-sm outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1.5 block">
                    Special Requests (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Birthday setup, family booth, high chair..."
                    className="w-full border border-gray-200 rounded-xl p-3.5 text-sm outline-none focus:border-red-500 resize-none"
                  />
                </div>

                {error && <p className="text-sm text-red-500 font-medium">{error}</p>}
                {success && (
                  <div className="flex items-center gap-2 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm font-semibold text-green-700">
                    <CheckCircle2 size={16} />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-gradient-to-r from-red-500 to-orange-500 text-white py-3.5 rounded-2xl font-bold text-sm hover:shadow-lg hover:shadow-red-500/30 transition disabled:opacity-60"
                >
                  {submitting ? "Submitting Request..." : "Confirm Table Reservation"}
                </button>
              </form>
            )}
          </div>

          {/* Side Info & My Bookings */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-3">
              <h3 className="font-black text-gray-900">Dining Information</h3>
              <p className="text-xs text-gray-500 flex items-start gap-2">
                <MapPin size={14} className="text-red-500 shrink-0 mt-0.5" />
                Military Road Near Public School, Sukkur, Sindh 65200
              </p>
              <p className="text-xs text-gray-500 flex items-center gap-2">
                <Clock size={14} className="text-red-500 shrink-0" />
                Mon–Sat: 12 PM – 1 AM · Sun: 10 AM – 12 AM
              </p>
              <p className="text-xs text-gray-500 flex items-center gap-2">
                <Phone size={14} className="text-red-500 shrink-0" />
                <a href="tel:+923315633133" className="text-red-500 font-semibold hover:underline">
                  0331-5633133
                </a>
              </p>
            </div>

            {user && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-4">
                <h3 className="font-black text-gray-900">Your Bookings</h3>
                {reservations.length === 0 ? (
                  <p className="text-xs text-gray-400">
                    You have no table reservations yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reservations.slice(0, 5).map((r) => (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-gray-100 bg-gray-50 p-3.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-gray-900">
                            {new Date(r.date).toLocaleDateString()} · {r.time}
                          </p>
                          <p className="text-xs text-gray-500">
                            Party of {r.partySize}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              STATUS_CLS[r.status] ?? "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {r.status}
                          </span>
                          {r.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => handleCancel(r.id)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50"
                              title="Cancel booking"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
