"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Banknote, CheckCircle2, CreditCard, Download, ShoppingBag, TrendingUp } from "lucide-react";

import { adminFetchAnalytics, type AnalyticsPayload } from "@/lib/firebase/admin-service";
import { fetchTopSellingItems } from "@/lib/admin/dashboard-api";
import { exportToCsv } from "@/lib/admin/export-csv";
import type { LoadState, RevenuePoint, TopSellingItem } from "@/lib/admin/types";
import { PageHeader } from "@/components/admin/common/PageHeader";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { StatsCard } from "@/components/admin/cards/StatsCard";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";
import { TopSellingItems } from "@/components/admin/charts/TopSellingItems";
import { OrderStatusBadge } from "@/components/admin/common/StatusBadge";
import { cn, formatCurrency } from "@/lib/admin/utils";

export default function AnalyticsPage() {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topState, setTopState] = useState<LoadState<TopSellingItem[]>>({
    status: "loading",
    data: null,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setTopState({ status: "loading", data: null });

    const [analyticsRes, topRes] = await Promise.all([
      adminFetchAnalytics(range),
      fetchTopSellingItems(8),
    ]);

    setLoading(false);
    if (analyticsRes.success) setData(analyticsRes.data);
    else setError(analyticsRes.message);

    if (topRes.success) setTopState({ status: "success", data: topRes.data });
    else setTopState({ status: "error", data: null, message: topRes.message });
  }, [range]);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminFetchAnalytics(range),
      fetchTopSellingItems(8),
    ]).then(([analyticsRes, topRes]) => {
      if (!active) return;
      setLoading(false);
      if (analyticsRes.success) setData(analyticsRes.data);
      else setError(analyticsRes.message);

      if (topRes.success) setTopState({ status: "success", data: topRes.data });
      else setTopState({ status: "error", data: null, message: topRes.message });
    });
    return () => {
      active = false;
    };
  }, [range]);

  const revenueState: LoadState<RevenuePoint[]> = loading
    ? { status: "loading", data: null }
    : error
    ? { status: "error", data: null, message: error }
    : { status: "success", data: data?.revenueSeries ?? [] };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Analytics"
        description="Revenue trends, order completion, payment split, and best sellers."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!data || loading}
              onClick={() => {
                if (!data) return;
                exportToCsv(
                  `pizza-town-analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`,
                  ["Date", "Revenue (PKR)", "Orders"],
                  [
                    ...data.revenueSeries.map((p) => [p.date, p.revenue, p.orders ?? 0]),
                    ["", "", ""],
                    ["SUMMARY", `Total Revenue (${range})`, data.summary.totalRevenue],
                    ["SUMMARY", `Total Orders (${range})`, data.summary.totalOrders],
                    ["SUMMARY", "Avg Order Value (PKR)", data.summary.avgOrderValue],
                    ["SUMMARY", "Completion Rate (%)", data.summary.completionRate],
                  ]
                );
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-surface-2)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <div className="flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1">
              {(["7d", "30d"] as const).map((r) => {
                const active = range === r;
                return (
                  <motion.button
                    key={r}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setRange(r)}
                    className={cn(
                      "relative rounded-lg px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "text-white"
                        : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="analytics-range-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--admin-ember)] shadow-[0_4px_12px_-4px_rgba(255,107,53,0.6)]"
                      />
                    )}
                    <span className="relative z-10">
                      Last {r === "7d" ? "7 days" : "30 days"}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        }
      />

      {error && !loading && <ErrorState message={error} onRetry={load} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label={`Revenue (${range})`}
          value={loading ? "—" : formatCurrency(data?.summary.totalRevenue ?? 0)}
          icon={Banknote}
          tone="basil"
        />
        <StatsCard
          label={`Orders (${range})`}
          value={loading ? "—" : String(data?.summary.totalOrders ?? 0)}
          icon={ShoppingBag}
          tone="ember"
        />
        <StatsCard
          label="Avg Order Value"
          value={loading ? "—" : formatCurrency(data?.summary.avgOrderValue ?? 0)}
          icon={TrendingUp}
          tone="semolina"
        />
        <StatsCard
          label="Completion Rate"
          value={loading ? "—" : `${data?.summary.completionRate ?? 0}%`}
          icon={CheckCircle2}
          tone="basil"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart state={revenueState} />
        </div>
        <div>
          <TopSellingItems state={topState} />
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <h2 className="mb-4 font-[family-name:var(--font-admin-display)] text-sm font-semibold text-[var(--admin-text)]">
              Order status breakdown
            </h2>
            {data.statusBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--admin-text-muted)]">No orders in this window.</p>
            ) : (
              <div className="space-y-2.5">
                {data.statusBreakdown.map((row) => (
                  <div
                    key={row.status}
                    className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3.5 py-2.5"
                  >
                    <OrderStatusBadge status={row.status} />
                    <span className="font-semibold tabular-nums text-sm text-[var(--admin-text)]">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <h2 className="mb-4 font-[family-name:var(--font-admin-display)] text-sm font-semibold text-[var(--admin-text)]">
              Payment methods
            </h2>
            {data.paymentBreakdown.length === 0 ? (
              <p className="text-xs text-[var(--admin-text-muted)]">No payments recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.paymentBreakdown.map((row) => (
                  <div
                    key={row.method}
                    className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[var(--admin-ember)]" />
                      <span className="text-sm font-medium uppercase text-[var(--admin-text)]">
                        {row.method}
                      </span>
                      <span className="text-xs text-[var(--admin-text-faint)] tabular-nums">
                        ({row.count} orders)
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums text-sm text-[var(--admin-text)]">
                      {formatCurrency(row.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
