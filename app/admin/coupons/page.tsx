"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Percent, Plus, Pencil, Trash2, Tag } from "lucide-react";

import { PageHeader } from "@/components/admin/ui/PageHeader";
import { Drawer } from "@/components/admin/ui/Drawer";
import { LoadingScreen } from "@/components/admin/ui/LoadingScreen";
import { ErrorState } from "@/components/admin/ui/ErrorState";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { StatusBadge } from "@/components/admin/ui/StatusBadge";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import { SearchInput } from "@/components/admin/common/SearchInput";
import {
  createCoupon,
  deleteCoupon,
  fetchCoupons,
  updateCoupon,
  type CouponItem,
  type CouponPayload,
} from "@/lib/admin/coupons-api";
import { formatCurrency, formatDate } from "@/lib/admin/utils";

export default function CouponsPage() {
  return (
    <ToasterProvider>
      <CouponsPageInner />
    </ToasterProvider>
  );
}

const EMPTY_FORM: CouponPayload = {
  code: "",
  type: "PERCENTAGE",
  value: 10,
  minOrderAmount: 0,
  maxUses: null,
  isActive: true,
  expiresAt: null,
};

function CouponsPageInner() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CouponItem | null>(null);
  const [form, setForm] = useState<CouponPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<CouponItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCoupons();
    setLoading(false);
    if (res.success) setCoupons(res.data);
    else setError(res.message);
  }, []);

  useEffect(() => {
    let active = true;
    fetchCoupons().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setCoupons(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  }

  function openEdit(c: CouponItem) {
    setEditing(c);
    setForm({
      code: c.code,
      type: c.type,
      value: c.value,
      minOrderAmount: c.minOrderAmount,
      maxUses: c.maxUses,
      isActive: c.isActive,
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : null,
    });
    setDrawerOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code.trim()) {
      toast("Coupon code is required.", "error");
      return;
    }
    setSaving(true);
    const payload: CouponPayload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      value: Number(form.value),
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
    };

    const res = editing
      ? await updateCoupon(editing.id, payload)
      : await createCoupon(payload);
    setSaving(false);

    if (res.success) {
      toast(editing ? "Coupon updated." : "Coupon created.", "success");
      setDrawerOpen(false);
      load();
    } else {
      toast(res.message, "error");
    }
  }

  async function handleToggleActive(c: CouponItem) {
    const res = await updateCoupon(c.id, { isActive: !c.isActive });
    if (res.success) {
      toast(`Coupon ${c.code} ${res.data.isActive ? "activated" : "paused"}.`, "success");
      load();
    } else {
      toast(res.message, "error");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await deleteCoupon(deleting.id);
    setDeleteLoading(false);
    if (res.success) {
      toast(`Coupon "${deleting.code}" deleted.`, "success");
      setDeleting(null);
      load();
    } else {
      toast(res.message, "error");
    }
  }

  const filtered = coupons.filter(
    (c) => !search.trim() || c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Coupons"
        description="Create promo codes, minimum order rules, and usage limits."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus size={15} />
            New Coupon
          </button>
        }
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by promo code…"
            className="max-w-xs"
          />
          <p className="text-xs text-[var(--admin-text-muted)] tabular-nums">
            {filtered.length} coupon{filtered.length === 1 ? "" : "s"}
          </p>
        </div>

        {loading ? (
          <LoadingScreen message="Loading coupons…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Percent size={20} />}
            title={search ? "No matching coupons" : "No coupons yet"}
            description={
              search
                ? "Try another promo code."
                : "Create your first promo code for customer checkout discounts."
            }
            action={
              !search ? (
                <button
                  type="button"
                  onClick={openCreate}
                  className="flex h-8 items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                >
                  <Plus size={13} />
                  New Coupon
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--admin-border)]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs font-medium text-[var(--admin-text-muted)]">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Min Order</th>
                  <th className="px-4 py-3">Uses</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--admin-surface-2)]">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-2.5 py-1 font-[family-name:var(--font-admin-mono)] text-xs font-semibold text-[var(--admin-text)]">
                        <Tag size={11} className="text-[var(--admin-accent)]" />
                        {c.code}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums text-[var(--admin-text)]">
                      {c.type === "PERCENTAGE" ? `${c.value}%` : formatCurrency(c.value)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[var(--admin-text-muted)]">
                      {c.minOrderAmount > 0 ? formatCurrency(c.minOrderAmount) : "None"}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[var(--admin-text-muted)]">
                      {c.usedCount} / {c.maxUses ?? "∞"}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--admin-text-muted)]">
                      {c.expiresAt ? formatDate(c.expiresAt) : "No expiry"}
                    </td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => handleToggleActive(c)} title="Toggle status">
                        <StatusBadge active={c.isActive} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                          title="Edit coupon"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(c)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--admin-text-muted)] hover:bg-red-500/10 hover:text-red-500"
                          title="Delete coupon"
                        >
                          <Trash2 size={13} />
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

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? `Edit ${editing.code}` : "New Coupon"}
        description={editing ? "Update discount rules or expiry." : "Add a new promotional code."}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
              Promo Code
            </label>
            <input
              type="text"
              required
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              placeholder="e.g. PIZZA20"
              className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 font-[family-name:var(--font-admin-mono)] text-sm uppercase text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                Discount Type
              </label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm((p) => ({ ...p, type: e.target.value as "PERCENTAGE" | "FLAT" }))
                }
                className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat Amount (Rs.)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                Value
              </label>
              <input
                type="number"
                min={1}
                step="any"
                required
                value={form.value}
                onChange={(e) => setForm((p) => ({ ...p, value: Number(e.target.value) }))}
                className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                Min Order (Rs.)
              </label>
              <input
                type="number"
                min={0}
                value={form.minOrderAmount}
                onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: Number(e.target.value) }))}
                className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
                Max Uses (optional)
              </label>
              <input
                type="number"
                min={1}
                value={form.maxUses ?? ""}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    maxUses: e.target.value ? Number(e.target.value) : null,
                  }))
                }
                placeholder="Unlimited"
                className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--admin-text)]">
              Expiry Date (optional)
            </label>
            <input
              type="date"
              value={form.expiresAt ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, expiresAt: e.target.value || null }))
              }
              className="h-9 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)] focus:border-[var(--admin-accent)] focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-3 text-sm text-[var(--admin-text)]">
            <span>Active</span>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-4 w-4 accent-[var(--admin-accent)]"
            />
          </label>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-10 flex-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] text-sm font-medium text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 flex-1 rounded-xl bg-[var(--admin-accent)] text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving…" : editing ? "Save Changes" : "Create Coupon"}
            </button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Coupon"
        description={`Delete promo code "${deleting?.code}"? Customers will no longer be able to apply it.`}
        confirmLabel="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </motion.div>
  );
}
