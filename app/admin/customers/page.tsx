"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { SearchInput } from "@/components/admin/common/SearchInput";
import { Pagination } from "@/components/admin/common/Pagination";
import { LoadingScreen } from "@/components/admin/common/LoadingScreen";
import { ErrorState } from "@/components/admin/common/ErrorState";
import { EmptyState } from "@/components/admin/common/EmptyState";
import { CustomersTable } from "@/components/admin/tables/CustomersTable";
import { CustomerDetailsDrawer } from "@/components/admin/modals/CustomerDetailsDrawer";
import { Toaster } from "@/components/admin/common/Toaster";
import { ToastProvider, useToast } from "@/lib/admin/toast";
import { fetchCustomers, updateCustomerUser } from "@/lib/admin/customers-api";
import type { Customer, PaginatedResult } from "@/lib/admin/types";

export default function CustomersPage() {
  return (
    <ToastProvider>
      <CustomersPageInner />
      <Toaster />
    </ToastProvider>
  );
}

function CustomersPageInner() {
  const { showToast } = useToast();
  const [result, setResult] = useState<PaginatedResult<Customer> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCustomers({
      page,
      pageSize: 20,
      search: search || undefined,
    });
    setLoading(false);
    if (res.success) setResult(res.data);
    else setError(res.message);
  }, [page, search]);

  useEffect(() => {
    const t = setTimeout(() => load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  const selectedCustomer =
    result?.items.find((c) => c.id === selectedId) ?? null;

  async function handleToggleActive(c: Customer) {
    if (c.isGuest) return;
    const res = await updateCustomerUser(c.id, { isActive: !(c.isActive ?? true) });
    if (res.success) {
      showToast(
        `${c.name} ${res.data.isActive ? "activated" : "deactivated"}.`,
        "success"
      );
      load();
    } else {
      showToast(res.message, "error");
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
        title="Customers"
        description="Registered accounts and guest shoppers with lifetime order totals."
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search by name, email, or phone…"
            className="max-w-xs"
          />
          {result && (
            <p className="text-xs text-[var(--admin-text-muted)] tabular-nums">
              {result.total} customer{result.total === 1 ? "" : "s"}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !result || result.items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="Registered users and guest buyers will appear here."
          />
        ) : (
          <>
            <CustomersTable
              customers={result.items}
              onSelect={setSelectedId}
            />
            {selectedCustomer && !selectedCustomer.isGuest && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-2.5 text-xs">
                <span className="text-[var(--admin-text-muted)]">
                  Selected: <strong className="text-[var(--admin-text)]">{selectedCustomer.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleActive(selectedCustomer)}
                  className="font-medium text-[var(--admin-ember)] hover:underline"
                >
                  {selectedCustomer.isActive === false ? "Activate Account" : "Deactivate Account"}
                </button>
              </div>
            )}
            <Pagination
              page={result.page}
              totalPages={result.totalPages}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <CustomerDetailsDrawer
        customer={selectedCustomer}
        onClose={() => setSelectedId(null)}
      />
    </motion.div>
  );
}
