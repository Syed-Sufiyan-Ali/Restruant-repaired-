"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CalendarClock, Mail, ShoppingBag } from "lucide-react";
import { fetchDashboardStats } from "@/lib/admin/dashboard-api";
import { fetchReservations } from "@/lib/admin/reservations-api";
import { fetchContactMessages } from "@/lib/admin/messages-api";

interface AlertCounts {
  pendingOrders: number;
  pendingReservations: number;
  unreadMessages: number;
}

export function NavbarNotifications() {
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<AlertCounts>({
    pendingOrders: 0,
    pendingReservations: 0,
    unreadMessages: 0,
  });
  const ref = useRef<HTMLDivElement>(null);

  const loadCounts = useCallback(async () => {
    const [dashRes, resRes, msgRes] = await Promise.all([
      fetchDashboardStats(),
      fetchReservations({ status: "PENDING", pageSize: 1 }),
      fetchContactMessages(1),
    ]);
    setCounts({
      pendingOrders: dashRes.success ? dashRes.data.stats.pendingOrders : 0,
      pendingReservations: resRes.success ? resRes.data.total : 0,
      unreadMessages: msgRes.success
        ? msgRes.data.messages.filter((m) => !m.isRead).length
        : 0,
    });
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDashboardStats(),
      fetchReservations({ status: "PENDING", pageSize: 1 }),
      fetchContactMessages(1),
    ]).then(([dashRes, resRes, msgRes]) => {
      if (!active) return;
      setCounts({
        pendingOrders: dashRes.success ? dashRes.data.stats.pendingOrders : 0,
        pendingReservations: resRes.success ? resRes.data.total : 0,
        unreadMessages: msgRes.success
          ? msgRes.data.messages.filter((m) => !m.isRead).length
          : 0,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const totalAlerts =
    counts.pendingOrders + counts.pendingReservations + counts.unreadMessages;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadCounts();
        }}
        className="relative rounded-lg p-2 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {totalAlerts > 0 && (
          <span className="absolute right-1 top-1 flex h-2 w-2 rounded-full bg-[var(--admin-ember)]" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 shadow-[var(--admin-shadow)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[var(--admin-text)]">Activity alerts</p>
            {totalAlerts > 0 && (
              <span className="rounded-full bg-[var(--admin-ember-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-ember)] tabular-nums">
                {totalAlerts} pending
              </span>
            )}
          </div>
          {totalAlerts === 0 ? (
            <p className="mt-2 text-xs text-[var(--admin-text-muted)]">
              You&apos;re all caught up. Pending orders, table requests, and contact messages will appear here.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {counts.pendingOrders > 0 && (
                <Link
                  href="/admin/orders"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 py-2 text-xs hover:bg-[var(--admin-surface-hover)]"
                >
                  <span className="flex items-center gap-2 text-[var(--admin-text)]">
                    <ShoppingBag className="h-3.5 w-3.5 text-[var(--admin-ember)]" />
                    Pending orders
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--admin-ember)]">
                    {counts.pendingOrders}
                  </span>
                </Link>
              )}
              {counts.pendingReservations > 0 && (
                <Link
                  href="/admin/reservations"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 py-2 text-xs hover:bg-[var(--admin-surface-hover)]"
                >
                  <span className="flex items-center gap-2 text-[var(--admin-text)]">
                    <CalendarClock className="h-3.5 w-3.5 text-[var(--admin-semolina)]" />
                    Pending reservations
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--admin-semolina)]">
                    {counts.pendingReservations}
                  </span>
                </Link>
              )}
              {counts.unreadMessages > 0 && (
                <Link
                  href="/admin/messages"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-3 py-2 text-xs hover:bg-[var(--admin-surface-hover)]"
                >
                  <span className="flex items-center gap-2 text-[var(--admin-text)]">
                    <Mail className="h-3.5 w-3.5 text-[var(--admin-basil)]" />
                    Unread messages
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--admin-basil)]">
                    {counts.unreadMessages}
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
