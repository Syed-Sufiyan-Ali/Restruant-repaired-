"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, EyeOff, MessageSquareQuote, Star, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { SearchInput } from "@/components/admin/common/SearchInput";
import { Pagination } from "@/components/admin/common/Pagination";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { EmptyState } from "@/components/admin/common/EmptyState";
import { StatusBadge } from "@/components/admin/common/StatusBadge";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import {
  deleteAdminReview,
  fetchAdminReviews,
  updateReviewApproval,
  type AdminReview,
} from "@/lib/admin/reviews-api";
import type { PaginatedResult } from "@/lib/admin/types";
import { cn, formatDateTime } from "@/lib/admin/utils";

const TABS = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
];

export default function ReviewsPage() {
  return (
    <ToasterProvider>
      <ReviewsPageInner />
    </ToasterProvider>
  );
}

function ReviewsPageInner() {
  const { toast } = useToast();
  const [result, setResult] = useState<PaginatedResult<AdminReview> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminReview | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminReviews({
      page,
      pageSize: 20,
      status: status || undefined,
      search: search || undefined,
    });
    setLoading(false);
    if (res.success) setResult(res.data);
    else setError(res.message);
  }, [page, status, search]);

  useEffect(() => {
    const t = setTimeout(() => load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  async function handleToggle(review: AdminReview) {
    const res = await updateReviewApproval(review.id, !review.isApproved);
    if (res.success) {
      toast(
        res.data.isApproved ? "Review approved and published." : "Review hidden from storefront.",
        "success"
      );
      load();
    } else {
      toast(res.message, "error");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await deleteAdminReview(deleting.id);
    setDeleteLoading(false);
    if (res.success) {
      toast("Review deleted.", "success");
      setDeleting(null);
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
        title="Reviews"
        description="Approve, hide, or remove customer product reviews."
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {TABS.map((tab) => (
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
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search reviews, items, or users…"
            className="max-w-xs"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !result || result.items.length === 0 ? (
          <EmptyState
            icon={MessageSquareQuote}
            title="No reviews found"
            description="Customer reviews on menu items will appear here for moderation."
          />
        ) : (
          <>
            <div className="divide-y divide-[var(--admin-border)]">
              {result.items.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-start"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-[var(--admin-text)]">
                        {r.user.name}
                      </span>
                      <span className="text-xs text-[var(--admin-text-faint)]">on</span>
                      <span className="rounded-md bg-[var(--admin-surface-2)] px-2 py-0.5 text-xs font-medium text-[var(--admin-text)]">
                        {r.menuItem.name}
                      </span>
                      <StatusBadge
                        label={r.isApproved ? "Approved" : "Pending"}
                        tone={r.isApproved ? "basil" : "semolina"}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={13}
                          className={
                            idx < r.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-[var(--admin-border)]"
                          }
                        />
                      ))}
                      <span className="ml-2 text-xs text-[var(--admin-text-faint)]">
                        {formatDateTime(r.createdAt)}
                      </span>
                    </div>
                    {r.comment && (
                      <p className="text-sm text-[var(--admin-text-muted)]">{r.comment}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(r)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium",
                        r.isApproved
                          ? "border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)]"
                          : "border-[var(--admin-basil-soft)] text-[var(--admin-basil)] hover:bg-[var(--admin-basil-soft)]"
                      )}
                    >
                      {r.isApproved ? (
                        <>
                          <EyeOff size={13} /> Hide
                        </>
                      ) : (
                        <>
                          <Check size={13} /> Approve
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(r)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--admin-border)] text-[var(--admin-text-muted)] hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-500"
                      title="Delete review"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={result.page}
              totalPages={result.totalPages}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Review"
        description={`Permanently delete this review by ${deleting?.user.name ?? "customer"}?`}
        confirmLabel="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </motion.div>
  );
}
