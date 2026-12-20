"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Download, Receipt, ShoppingBag } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { SearchInput } from "@/components/admin/common/SearchInput";
import { Pagination } from "@/components/admin/common/Pagination";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { EmptyState } from "@/components/admin/common/EmptyState";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import { OrdersTable } from "@/components/admin/tables/OrdersTable";
import { OrderStatusFilter } from "@/components/admin/orders/OrderStatusFilter";
import { OrderDetailDrawer } from "@/components/admin/orders/OrderDetailDrawer";

import { fetchOrders } from "@/lib/admin/orders-api";
import { exportToCsv } from "@/lib/admin/export-csv";
import type { Order, PaginatedResult } from "@/lib/admin/types";

const PAGE_SIZE = 20;

export default function OrdersPage() {
  return (
    <ToasterProvider>
      <OrdersPageInner />
    </ToasterProvider>
  );
}

function OrdersPageInner() {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);

  const [result, setResult] = useState<PaginatedResult<Order> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOrders({
      page,
      pageSize: PAGE_SIZE,
      search: search || undefined,
      status: statusFilter || undefined,
    });
    setLoading(false);

    if (res.success) {
      setResult(res.data);
    } else {
      setError(res.message);
    }
  }, [page, search, statusFilter]);

  async function handleExportCsv() {
    setExporting(true);
    const res = await fetchOrders({
      page: 1,
      pageSize: 5000,
      search: search || undefined,
      status: statusFilter || undefined,
    });
    setExporting(false);
    if (!res.success) {
      toast(res.message, "error");
      return;
    }
    if (res.data.items.length === 0) {
      toast("No orders available to export.", "error");
      return;
    }
    exportToCsv(
      `pizza-town-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Order Number",
        "Date",
        "Source",
        "Type",
        "Status",
        "Customer",
        "Phone",
        "Payment Method",
        "Payment Status",
        "Subtotal (PKR)",
        "Discount (PKR)",
        "Tax (PKR)",
        "Delivery Fee (PKR)",
        "Total (PKR)",
      ],
      res.data.items.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toLocaleString("en-PK"),
        o.source || "ONLINE",
        o.type || "DELIVERY",
        o.status,
        o.user?.name || o.guestName || "Guest",
        o.user?.phone || o.guestPhone || "",
        o.paymentMethod,
        o.paymentStatus,
        o.subtotal,
        o.discountAmount,
        o.taxAmount,
        o.deliveryFee,
        o.totalAmount,
      ])
    );
    toast(`Exported ${res.data.items.length} orders to CSV.`, "success");
  }

  useEffect(() => {
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }
    searchTimeout.current = setTimeout(() => {
      setPage(1);
    }, 300);
    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, [search]);

  useEffect(() => {
    let active = true;
    fetchOrders({
      page,
      pageSize: PAGE_SIZE,
      search: search || undefined,
      status: statusFilter || undefined,
    }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setResult(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, [page, search, statusFilter]);

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="flex flex-col gap-6"
      >
        {/* Header */}
        <PageHeader
          title="Orders"
          description="View, print thermal receipts/KOTs, and manage customer and POS orders."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={exporting}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-surface-2)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? "Exporting…" : "Export CSV"}
              </button>
              <Link
                href="/admin/pos"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--admin-ember)] px-3.5 text-xs font-semibold text-white transition hover:opacity-90"
              >
                <Receipt className="h-3.5 w-3.5" />
                New POS Bill
              </Link>
            </div>
          }
        />

        {/* Filters bar */}
        <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
          <div className="flex flex-col gap-3">
            <OrderStatusFilter
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            />
            <div className="flex items-center gap-3">
              <SearchInput
                value={search}
                onChange={(v) => setSearch(v)}
                placeholder="Search by order number or customer…"
                className="max-w-xs"
              />
              {result && (
                <p className="text-xs text-[var(--admin-text-muted)]">
                  {result.total} order{result.total !== 1 ? "s" : ""}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
          {loading ? (
            <LoadingScreen />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : !result || result.items.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={
                search || statusFilter
                  ? "No orders match your filters"
                  : "No orders yet"
              }
              description={
                search || statusFilter
                  ? "Try adjusting your search or filter."
                  : "Orders will appear here once customers start placing them."
              }
            />
          ) : (
            <>
              <OrdersTable
    orders={result.items}
    onSelect={setSelectedOrderId}
/>
              <Pagination
                page={result.page}
                totalPages={result.totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </motion.div>

      {/* Detail drawer — rendered outside the motion div so it sits above everything */}
      <OrderDetailDrawer
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
        onStatusUpdated={load}
      />
    </>
  );
}
