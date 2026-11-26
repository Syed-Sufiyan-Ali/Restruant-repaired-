"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CalendarClock } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { SearchInput } from "@/components/admin/common/SearchInput";
import { Pagination } from "@/components/admin/common/Pagination";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { EmptyState } from "@/components/admin/common/EmptyState";
import { ReservationsTable } from "@/components/admin/tables/ReservationsTable";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import {
  fetchReservations,
  updateReservationStatus,
} from "@/lib/admin/reservations-api";
import type { PaginatedResult, Reservation } from "@/lib/admin/types";
import { cn } from "@/lib/admin/utils";

const STATUS_TABS = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

export default function ReservationsPage() {
  return (
    <ToasterProvider>
      <ReservationsPageInner />
    </ToasterProvider>
  );
}

function ReservationsPageInner() {
  const { toast } = useToast();
  const [result, setResult] = useState<PaginatedResult<Reservation> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchReservations({
      page,
      pageSize: 20,
      status: status || undefined,
      search: search || undefined,
      date: dateFilter || undefined,
    });
    setLoading(false);
    if (res.success) setResult(res.data);
    else setError(res.message);
  }, [page, status, search, dateFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      load();
    }, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function handleStatus(
    id: string,
    next: "CONFIRMED" | "CANCELLED" | "COMPLETED"
  ) {
    setUpdatingId(id);
    const res = await updateReservationStatus(id, next);
    setUpdatingId(null);
    if (res.success) {
      toast(`Reservation marked ${next.toLowerCase()}.`, "success");
      load();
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
        title="Reservations"
        description="Confirm, complete, or cancel incoming dining table bookings."
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  status === tab.value
                    ? "bg-[var(--admin-ember)] text-white"
                    : "border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search guest name or phone…"
              className="max-w-xs"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 text-xs text-[var(--admin-text)] focus:outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter("");
                  setPage(1);
                }}
                className="text-xs text-[var(--admin-ember)] hover:underline"
              >
                Clear date
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !result || result.items.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No reservations found"
            description={
              status || search || dateFilter
                ? "Try clearing a filter to see more bookings."
                : "Table reservations submitted by guests will appear here."
            }
          />
        ) : (
          <>
            <ReservationsTable
              reservations={result.items}
              updatingId={updatingId}
              onAccept={(id) => handleStatus(id, "CONFIRMED")}
              onReject={(id) => handleStatus(id, "CANCELLED")}
              onComplete={(id) => handleStatus(id, "COMPLETED")}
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
  );
}
