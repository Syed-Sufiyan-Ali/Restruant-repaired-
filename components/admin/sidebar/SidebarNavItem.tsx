"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import type { NavItem } from "@/lib/admin/constants";
import { cn } from "@/lib/admin/utils";

interface SidebarNavItemProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate: () => void;
}

export function SidebarNavItem({ item, active, collapsed, onNavigate }: SidebarNavItemProps) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-[color,transform] duration-150 active:scale-[0.98]",
        active
          ? "font-medium text-[var(--admin-ember)]"
          : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)]"
      )}
    >
      {active && (
        <motion.span
          layoutId="admin-sidebar-active-bg"
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="pointer-events-none absolute inset-0 rounded-lg bg-[var(--admin-ember-soft)]"
        />
      )}
      {active && (
        <motion.span
          layoutId="admin-sidebar-active-bar"
          transition={{ type: "spring", stiffness: 460, damping: 34 }}
          className="admin-ember-dot pointer-events-none absolute left-0 h-5 w-0.5 rounded-r-full bg-[var(--admin-ember)]"
        />
      )}
      <Icon
        className={cn(
          "relative z-10 h-4 w-4 shrink-0 transition-transform duration-200 ease-out",
          active ? "scale-105" : "group-hover:scale-110"
        )}
      />
      {!collapsed && (
        <span
          className={cn(
            "relative z-10 whitespace-nowrap transition-transform duration-200 ease-out",
            !active && "group-hover:translate-x-0.5"
          )}
        >
          {item.label}
        </span>
      )}
    </Link>
  );
}
