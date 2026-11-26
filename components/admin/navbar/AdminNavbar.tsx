"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu as MenuIcon, Search, ShoppingBag, UtensilsCrossed, ArrowRight, X } from "lucide-react";
import type { AdminUser } from "@/lib/admin/hooks";
import { NAV_ITEMS } from "@/lib/admin/constants";
import { fetchOrders } from "@/lib/admin/orders-api";
import { fetchMenuItems, type MenuItem } from "@/lib/admin/menu-api";
import type { Order } from "@/lib/admin/types";
import { formatCurrency } from "@/lib/admin/utils";
import { ThemeToggle } from "../common/ThemeToggle";
import { NavbarBreadcrumb } from "./NavbarBreadcrumb";
import { NavbarNotifications } from "./NavbarNotifications";
import { NavbarProfileMenu } from "./NavbarProfileMenu";

interface AdminNavbarProps {
  user: AdminUser | null;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export function AdminNavbar({ user, onOpenMobileMenu, onLogout }: AdminNavbarProps) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
    setOrders([]);
    setMenuItems([]);
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "Escape") {
        closeSearch();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const id = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(id);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      const [ordRes, itemRes] = await Promise.all([
        fetchOrders({ search: trimmed, pageSize: 4 }),
        fetchMenuItems({ search: trimmed, limit: 4 }),
      ]);
      setOrders(ordRes.success ? ordRes.data.items : []);
      setMenuItems(itemRes.success ? itemRes.data.items : []);
      setSearching(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  const matchingNav = NAV_ITEMS.filter(
    (item) => !query.trim() || item.label.toLowerCase().includes(query.trim().toLowerCase())
  ).slice(0, 6);

  function go(href: string) {
    closeSearch();
    router.push(href);
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[var(--admin-border)] bg-[var(--admin-surface)]/80 px-4 backdrop-blur-md sm:px-6">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] lg:hidden"
          aria-label="Open menu"
        >
          <MenuIcon className="h-5 w-5" />
        </button>

        <NavbarBreadcrumb />

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 py-2 text-sm text-[var(--admin-text-faint)] hover:border-[var(--admin-ember)]/40 hover:text-[var(--admin-text)] sm:flex"
          >
            <Search className="h-4 w-4" />
            <span>Search orders, menu items…</span>
            <kbd className="ml-6 rounded border border-[var(--admin-border)] px-1.5 py-0.5 font-[family-name:var(--font-admin-mono)] text-[10px]">
              ⌘K
            </kbd>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="rounded-lg p-2 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] sm:hidden"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>
          <NavbarNotifications />
          <ThemeToggle />
          <div className="mx-1 h-6 w-px bg-[var(--admin-border)]" />
          <NavbarProfileMenu user={user} onLogout={onLogout} />
        </div>
      </header>

      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20 backdrop-blur-xs"
          onClick={closeSearch}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-[var(--admin-border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--admin-text-faint)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (!val.trim()) {
                    setOrders([]);
                    setMenuItems([]);
                  }
                }}
                placeholder="Search orders, menu items, or jump to a section…"
                className="flex-1 bg-transparent text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-faint)] focus:outline-none"
              />
              <button
                type="button"
                onClick={closeSearch}
                className="rounded-lg p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)]"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-3 space-y-4">
              {searching && (
                <p className="px-2 py-2 text-xs text-[var(--admin-text-muted)]">Searching…</p>
              )}

              {query.trim() && orders.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--admin-text-faint)]">
                    Orders
                  </p>
                  <div className="space-y-1">
                    {orders.map((order) => (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => go("/admin/orders")}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[var(--admin-surface-2)]"
                      >
                        <span className="flex items-center gap-2 text-[var(--admin-text)]">
                          <ShoppingBag className="h-3.5 w-3.5 text-[var(--admin-ember)]" />
                          <span className="font-[family-name:var(--font-admin-mono)]">#{order.orderNumber}</span>
                          <span className="text-[var(--admin-text-muted)]">
                            {(order.user ?? order.customer)?.name ?? order.guestName ?? "Guest"}
                          </span>
                        </span>
                        <span className="font-medium tabular-nums text-[var(--admin-text)]">
                          {formatCurrency(order.totalAmount)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {query.trim() && menuItems.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--admin-text-faint)]">
                    Menu Items
                  </p>
                  <div className="space-y-1">
                    {menuItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => go("/admin/menu")}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[var(--admin-surface-2)]"
                      >
                        <span className="flex items-center gap-2 text-[var(--admin-text)]">
                          <UtensilsCrossed className="h-3.5 w-3.5 text-[var(--admin-semolina)]" />
                          {item.name}
                        </span>
                        <span className="tabular-nums text-[var(--admin-text-muted)]">
                          {formatCurrency(Number(item.basePrice))}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingNav.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--admin-text-faint)]">
                    Quick Navigation
                  </p>
                  <div className="space-y-1">
                    {matchingNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => go(item.href)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
                            {item.label}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[var(--admin-text-faint)]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
