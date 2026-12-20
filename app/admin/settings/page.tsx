"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Save, ShieldCheck, Store } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import {
  fetchStoreSettings,
  updateStoreSettings,
  type StoreSettings,
} from "@/lib/admin/settings-api";

export default function SettingsPage() {
  return (
    <ToasterProvider>
      <SettingsPageInner />
    </ToasterProvider>
  );
}

function SettingsPageInner() {
  const { toast } = useToast();
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchStoreSettings();
    setLoading(false);
    if (res.success) setForm(res.data);
    else setError(res.message);
  }, []);

  useEffect(() => {
    let active = true;
    fetchStoreSettings().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setForm(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    const res = await updateStoreSettings({
      restaurantName: form.restaurantName,
      tagline: form.tagline,
      phone: form.phone,
      secondaryPhone: form.secondaryPhone,
      email: form.email,
      address: form.address,
      deliveryFee: Number(form.deliveryFee),
      freeDeliveryThreshold: Number(form.freeDeliveryThreshold),
      taxRate: Number(form.taxRate),
      openingHours: form.openingHours,
      announcementBanner: form.announcementBanner,
      acceptingOrders: form.acceptingOrders,
      acceptingReservations: form.acceptingReservations,
    });
    setSaving(false);
    if (res.success) {
      setForm(res.data);
      toast("Store settings saved.", "success");
    } else {
      toast(res.message, "error");
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Settings"
        description="Manage restaurant contact details, delivery pricing, hours, and ordering availability."
        actions={
          <Link
            href="/admin/team"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-surface-2)]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--admin-ember)]" />
            Manage Staff &amp; Roles
          </Link>
        }
      />

      {loading ? (
        <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6">
          <LoadingScreen />
        </div>
      ) : error || !form ? (
        <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6">
          <ErrorState message={error ?? "Failed to load settings"} onRetry={load} />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Store Profile */}
            <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-[var(--admin-border)] pb-3">
                <Store className="h-4 w-4 text-[var(--admin-ember)]" />
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                  Store Profile
                </h2>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  required
                  value={form.restaurantName}
                  onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Tagline
                </label>
                <input
                  type="text"
                  required
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                    Primary Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                    Secondary Phone
                  </label>
                  <input
                    type="text"
                    value={form.secondaryPhone}
                    onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Contact Email
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Address
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>
            </div>

            {/* Operations & Pricing */}
            <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 space-y-4">
              <div className="border-b border-[var(--admin-border)] pb-3">
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                  Delivery, Hours &amp; Availability
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                    Delivery Fee (Rs.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.deliveryFee}
                    onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                    Free Delivery Above
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.freeDeliveryThreshold}
                    onChange={(e) =>
                      setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })
                    }
                    className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    value={form.taxRate}
                    onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                    className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Opening Hours
                </label>
                <input
                  type="text"
                  required
                  value={form.openingHours}
                  onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                  Announcement Banner
                </label>
                <input
                  type="text"
                  value={form.announcementBanner}
                  onChange={(e) => setForm({ ...form, announcementBanner: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-ember)] focus:outline-none"
                />
              </div>

              <div className="space-y-3 pt-2">
                <label className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-3 text-sm text-[var(--admin-text)]">
                  <div>
                    <p className="font-medium">Accepting Online Orders</p>
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      Allow customers to submit checkout orders.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.acceptingOrders}
                    onChange={(e) => setForm({ ...form, acceptingOrders: e.target.checked })}
                    className="h-4 w-4 accent-[var(--admin-ember)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-3 text-sm text-[var(--admin-text)]">
                  <div>
                    <p className="font-medium">Accepting Table Reservations</p>
                    <p className="text-xs text-[var(--admin-text-muted)]">
                      Allow diners to book tables online.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.acceptingReservations}
                    onChange={(e) =>
                      setForm({ ...form, acceptingReservations: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--admin-ember)]"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--admin-ember)] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save Settings"}
            </button>
          </div>
        </form>
      )}
    </motion.div>
  );
}
