"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { LayoutGrid, Plus } from "lucide-react";

import { PageHeader } from "@/components/admin/ui/PageHeader";
import { LoadingScreen } from "@/components/admin/ui/LoadingScreen";
import { ErrorState } from "@/components/admin/ui/ErrorState";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog";
import { ToasterProvider, useToast } from "@/components/admin/ui/Toaster";
import { CategoriesTable } from "@/components/admin/tables/CategoriesTable";
import { CategoryModal } from "@/components/admin/modals/CategoryModal";
import { SearchInput } from "@/components/admin/common/SearchInput";
import {
  deleteCategory,
  fetchCategories,
  type MenuCategory,
} from "@/lib/admin/menu-api";

export default function CategoriesPage() {
  return (
    <ToasterProvider>
      <CategoriesPageInner />
    </ToasterProvider>
  );
}

function CategoriesPageInner() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuCategory | null>(null);
  const [deleting, setDeleting] = useState<MenuCategory | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCategories(true);
    setLoading(false);
    if (res.success) setCategories(res.data);
    else setError(res.message);
  }, []);

  useEffect(() => {
    let active = true;
    fetchCategories(true).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success) setCategories(res.data);
      else setError(res.message);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    const res = await deleteCategory(deleting.id);
    setDeleteLoading(false);
    if (res.success) {
      toast(`Category "${deleting.name}" deleted.`, "success");
      setDeleting(null);
      load();
    } else {
      toast(res.message, "error");
    }
  }

  const filtered = categories.filter(
    (c) =>
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <PageHeader
        title="Categories"
        description="Organize your menu into clear sections and control display order."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus size={15} />
            New Category
          </button>
        }
      />

      <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search categories…"
            className="max-w-xs"
          />
          <p className="text-xs text-[var(--admin-text-muted)] tabular-nums">
            {filtered.length} categor{filtered.length === 1 ? "y" : "ies"}
          </p>
        </div>

        {loading ? (
          <LoadingScreen message="Loading categories…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<LayoutGrid size={20} />}
            title={search ? "No matching categories" : "No categories yet"}
            description={
              search
                ? "Try a different search term."
                : "Create your first category to start organizing menu items."
            }
            action={
              !search ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setModalOpen(true);
                  }}
                  className="flex h-8 items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                >
                  <Plus size={13} />
                  New Category
                </button>
              ) : undefined
            }
          />
        ) : (
          <CategoriesTable
            categories={filtered}
            onEdit={(cat) => {
              setEditing(cat);
              setModalOpen(true);
            }}
            onDelete={setDeleting}
          />
        )}
      </div>

      <CategoryModal
        open={modalOpen}
        category={editing}
        onClose={() => setModalOpen(false)}
        onSaved={load}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Category"
        description={`Delete "${deleting?.name}"? Make sure no menu items depend on this category before deleting.`}
        confirmLabel="Delete"
        destructive
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </motion.div>
  );
}
