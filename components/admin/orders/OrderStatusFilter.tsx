"use client";

import { motion } from "framer-motion";

interface Tab {
  value: string;
  label: string;
}

const TABS: Tab[] = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PREPARING", label: "Preparing" },
  { value: "ON_THE_WAY", label: "On The Way" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

interface OrderStatusFilterProps {
  value: string;
  onChange: (value: string) => void;
}

export function OrderStatusFilter({ value, onChange }: OrderStatusFilterProps) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
      {TABS.map((tab) => {
        const active = tab.value === value;
        return (
          <motion.button
            key={tab.value}
            type="button"
            whileHover={active ? undefined : { y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            onClick={() => onChange(tab.value)}
            className={`relative h-8 flex-shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
              active
                ? "text-white"
                : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="order-status-filter-pill"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--admin-accent)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.6)]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
