"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Banknote,
  ShoppingBag,
  Clock,
  ChefHat,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Receipt,
} from "lucide-react";
import {
  fetchDashboardStats,
  fetchRevenueChart,
  fetchTopSellingItems,
} from "@/lib/admin/dashboard-api";
import type {
  DashboardStats,
  LoadState,
  Order,
  RevenuePoint,
  TopSellingItem,
} from "@/lib/admin/types";
import { RevenueChart } from "@/components/admin/charts/RevenueChart";
import { TopSellingItems } from "@/components/admin/charts/TopSellingItems";
import { RecentOrdersTable } from "@/components/admin/tables/RecentOrdersTable";
import { PageHeader } from "@/components/admin/common/PageHeader";

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  delay: number;
}

function StatCard({ label, value, icon: Icon, iconColor, iconBg, delay }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut", delay }}
      className="admin-hover-card group flex items-center gap-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-sm"
    >
      <div
        className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ease-out group-hover:scale-110 ${iconBg}`}
      >
        <Icon size={20} className={iconColor} />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold tabular-nums text-[var(--admin-text)]">{value}</p>
        <p className="mt-0.5 truncate text-xs text-[var(--admin-text-muted)]">{label}</p>
      </div>
    </motion.div>
  );
}

function SkeletonCard({ delay }: { delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, delay }}
      className="flex items-center gap-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 shadow-sm"
    >
      <div className="h-11 w-11 flex-shrink-0 animate-pulse rounded-xl bg-[var(--admin-surface-2)]" />
      <div className="flex flex-col gap-2">
        <div className="h-7 w-20 animate-pulse rounded-lg bg-[var(--admin-surface-2)]" />
        <div className="h-3 w-28 animate-pulse rounded-md bg-[var(--admin-surface-2)]" />
      </div>
    </motion.div>
  );
}

interface CardConfig {
  key: keyof DashboardStats;
  label: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  format: (v: number) => string;
}

const CARDS: CardConfig[] = [
  {
    key: "todayRevenue",
    label: "Today's Revenue",
    icon: Banknote,
    iconColor: "text-emerald-500",
    iconBg: "bg-emerald-500/10",
    format: (v) => `Rs. ${Number(v || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 })}`,
  },
  {
    key: "todayOrders",
    label: "Today's Orders",
    icon: ShoppingBag,
    iconColor: "text-blue-500",
    iconBg: "bg-blue-500/10",
    format: (v) => String(v ?? 0),
  },
  {
    key: "pendingOrders",
    label: "Pending Orders",
    icon: Clock,
    iconColor: "text-amber-500",
    iconBg: "bg-amber-500/10",
    format: (v) => String(v ?? 0),
  },
  {
    key: "preparingOrders",
    label: "Preparing",
    icon: ChefHat,
    iconColor: "text-violet-500",
    iconBg: "bg-violet-500/10",
    format: (v) => String(v ?? 0),
  },
  {
    key: "deliveredToday",
    label: "Delivered Today",
    icon: CheckCircle2,
    iconColor: "text-emerald-500",
    iconBg: "bg-emerald-500/10",
    format: (v) => String(v ?? 0),
  },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revenueState, setRevenueState] = useState<LoadState<RevenuePoint[]>>({
    status: "loading",
    data: null,
  });
  const [topItemsState, setTopItemsState] = useState<LoadState<TopSellingItem[]>>({
    status: "loading",
    data: null,
  });
  const [recentState, setRecentState] = useState<LoadState<Order[]>>({
    status: "loading",
    data: null,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRevenueState({ status: "loading", data: null });
    setTopItemsState({ status: "loading", data: null });
    setRecentState({ status: "loading", data: null });

    const [dashRes, revRes, topRes] = await Promise.all([
      fetchDashboardStats(),
      fetchRevenueChart("7d"),
      fetchTopSellingItems(5),
    ]);

    setLoading(false);

    if (dashRes.success) {
      setStats(dashRes.data.stats);
      setRecentState({ status: "success", data: dashRes.data.recentOrders ?? [] });
    } else {
      setError(dashRes.message);
      setRecentState({ status: "error", data: null, message: dashRes.message });
    }

    if (revRes.success) {
      setRevenueState({ status: "success", data: revRes.data });
    } else {
      setRevenueState({ status: "error", data: null, message: revRes.message });
    }

    if (topRes.success) {
      setTopItemsState({ status: "success", data: topRes.data });
    } else {
      setTopItemsState({ status: "error", data: null, message: topRes.message });
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDashboardStats(),
      fetchRevenueChart("7d"),
      fetchTopSellingItems(5),
    ]).then(([dashRes, revRes, topRes]) => {
      if (!active) return;
      setLoading(false);

      if (dashRes.success) {
        setStats(dashRes.data.stats);
        setRecentState({ status: "success", data: dashRes.data.recentOrders ?? [] });
      } else {
        setError(dashRes.message);
        setRecentState({ status: "error", data: null, message: dashRes.message });
      }

      if (revRes.success) {
        setRevenueState({ status: "success", data: revRes.data });
      } else {
        setRevenueState({ status: "error", data: null, message: revRes.message });
      }

      if (topRes.success) {
        setTopItemsState({ status: "success", data: topRes.data });
      } else {
        setTopItemsState({ status: "error", data: null, message: topRes.message });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Dashboard"
        description="Today's kitchen, orders, and revenue overview at a glance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-surface-2)] disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <Link
              href="/admin/pos"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--admin-ember)] px-3.5 text-xs font-semibold text-white transition hover:opacity-90"
            >
              <Receipt size={13} />
              New POS Bill
            </Link>
          </div>
        }
      />

      {error && !loading && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0 text-red-500" />
            <p className="text-xs text-red-500">{error}</p>
          </div>
          <button
            onClick={load}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </motion.div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {loading
          ? CARDS.map((_, i) => <SkeletonCard key={i} delay={i * 0.04} />)
          : stats
          ? CARDS.map((card, i) => (
              <StatCard
                key={card.key}
                label={card.label}
                value={card.format(Number(stats[card.key] ?? 0))}
                icon={card.icon}
                iconColor={card.iconColor}
                iconBg={card.iconBg}
                delay={i * 0.04}
              />
            ))
          : null}
      </div>

      {/* Charts & Top Selling */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart state={revenueState} />
        </div>
        <div>
          <TopSellingItems state={topItemsState} />
        </div>
      </div>

      {/* Recent orders */}
      <RecentOrdersTable state={recentState} />
    </motion.div>
  );
}
