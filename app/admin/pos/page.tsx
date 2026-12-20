"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";

import { PageHeader } from "@/components/admin/common/PageHeader";
import { ToasterProvider } from "@/components/admin/ui/Toaster";
import { PosBillBuilder } from "@/components/admin/pos/PosBillBuilder";

export default function AdminPosPage() {
  return (
    <ToasterProvider>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="flex flex-col gap-6"
      >
        <PageHeader
          title="POS Billing"
          description="Create walk-in, dine-in, takeaway, and phone delivery bills with instant thermal receipt and KOT printing."
          actions={
            <Link
              href="/admin/orders"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 text-xs font-medium text-[var(--admin-text)] transition-colors hover:bg-[var(--admin-surface-2)]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              All Orders
            </Link>
          }
        />

        <PosBillBuilder />
      </motion.div>
    </ToasterProvider>
  );
}
