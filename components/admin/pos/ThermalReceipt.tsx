"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChefHat, Printer, ReceiptText, X } from "lucide-react";
import type { StoreSettings } from "@/lib/admin/settings-api";
import type { Order } from "@/lib/admin/types";

export type ReceiptMode = "customer" | "kot";

interface ThermalReceiptContentProps {
  order: Order;
  settings?: StoreSettings | null;
  mode: ReceiptMode;
  id?: string;
}

function fmtRs(amount: number): string {
  return `Rs.${Math.round(amount).toLocaleString("en-PK")}`;
}

function fmtOrderType(type?: string | null, tableNumber?: string | null): string {
  if (type === "DINE_IN") return tableNumber ? `DINE-IN (Table ${tableNumber})` : "DINE-IN";
  if (type === "PICKUP") return "TAKEAWAY / PICKUP";
  return "DELIVERY";
}

function fmtTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function ThermalReceiptContent({
  order,
  settings,
  mode,
  id = "pos-thermal-print-area",
}: ThermalReceiptContentProps) {
  const storeName = settings?.restaurantName || "Pizza Town Sukkur";
  const storeAddress = settings?.address || "Main Branch, Sukkur, Sindh";
  const storePhone = settings?.phone || "0300-0000000";
  const secondaryPhone = settings?.secondaryPhone || "";

  const customerName = order.user?.name || order.guestName || "Walk-In Customer";
  const customerPhone = order.user?.phone || order.guestPhone || "";
  const addressText = order.address
    ? [order.address.street, order.address.area, order.address.city].filter(Boolean).join(", ")
    : order.guestAddress || "";

  if (mode === "kot") {
    return (
      <div
        id={id}
        className="mx-auto w-full max-w-[300px] rounded-md border border-dashed border-neutral-400 bg-white p-4 font-mono text-[11px] leading-snug text-black shadow-sm"
      >
        <div className="border-b-2 border-dashed border-black pb-2 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest">
            *** Kitchen Order Ticket ***
          </p>
          <p className="mt-1 text-lg font-black tracking-tight">{order.orderNumber}</p>
          <p className="mt-0.5 inline-block border border-black px-2 py-0.5 text-[11px] font-bold uppercase">
            {fmtOrderType(order.type, order.tableNumber)}
          </p>
        </div>

        <div className="border-b border-dashed border-black py-2 text-[10px]">
          <div className="flex justify-between">
            <span>Time:</span>
            <span className="font-semibold">{fmtTimestamp(order.createdAt)}</span>
          </div>
          <div className="flex justify-between">
            <span>Customer:</span>
            <span className="font-semibold">{customerName}</span>
          </div>
          {order.cashierEmail && (
            <div className="flex justify-between">
              <span>Staff:</span>
              <span>{order.cashierEmail.split("@")[0]}</span>
            </div>
          )}
        </div>

        <div className="border-b-2 border-dashed border-black py-2">
          <div className="mb-1.5 flex justify-between border-b border-black pb-1 text-[10px] font-bold uppercase">
            <span>Qty</span>
            <span className="flex-1 pl-2">Item</span>
          </div>
          <div className="space-y-2">
            {order.items.map((item, idx) => (
              <div key={item.id || idx} className="flex items-start gap-2">
                <span className="min-w-[26px] text-sm font-black tabular-nums">
                  {item.quantity}x
                </span>
                <div className="flex-1">
                  <p className="text-[12px] font-bold leading-tight uppercase">
                    {item.menuItem.name}
                  </p>
                  {item.size?.label && (
                    <p className="text-[10px] font-semibold">Size: {item.size.label}</p>
                  )}
                  {item.addons && item.addons.length > 0 && (
                    <p className="text-[10px]">
                      + {item.addons.map((a) => a.label).join(", ")}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {order.note && (
          <div className="mt-2 border border-black p-1.5 text-[10px]">
            <p className="font-bold uppercase">Kitchen Note:</p>
            <p className="mt-0.5 whitespace-pre-wrap font-semibold">{order.note}</p>
          </div>
        )}

        <p className="mt-3 text-center text-[10px] font-bold uppercase">
          Total Items: {order.items.reduce((sum, i) => sum + i.quantity, 0)}
        </p>
      </div>
    );
  }

  return (
    <div
      id={id}
      className="mx-auto w-full max-w-[300px] rounded-md border border-dashed border-neutral-400 bg-white p-4 font-mono text-[11px] leading-snug text-black shadow-sm"
    >
      <div className="border-b-2 border-dashed border-black pb-2.5 text-center">
        <p className="text-base font-black uppercase tracking-tight">{storeName}</p>
        {settings?.tagline && (
          <p className="text-[10px] uppercase tracking-wide">{settings.tagline}</p>
        )}
        <p className="mt-1 text-[10px] leading-tight">{storeAddress}</p>
        <p className="text-[10px]">
          Tel: {storePhone}
          {secondaryPhone ? ` / ${secondaryPhone}` : ""}
        </p>
      </div>

      <div className="border-b border-dashed border-black py-2 text-[10px] space-y-0.5">
        <div className="flex justify-between font-bold text-[11px]">
          <span>BILL #</span>
          <span>{order.orderNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{fmtTimestamp(order.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span>Order Type:</span>
          <span className="font-bold">{fmtOrderType(order.type, order.tableNumber)}</span>
        </div>
        <div className="flex justify-between">
          <span>Customer:</span>
          <span className="font-semibold">{customerName}</span>
        </div>
        {customerPhone && (
          <div className="flex justify-between">
            <span>Phone:</span>
            <span>{customerPhone}</span>
          </div>
        )}
        {order.type === "DELIVERY" && addressText && (
          <div className="pt-0.5">
            <span className="font-semibold">Addr: </span>
            <span>{addressText}</span>
          </div>
        )}
        {order.cashierEmail && (
          <div className="flex justify-between">
            <span>Cashier:</span>
            <span>{order.cashierEmail.split("@")[0]}</span>
          </div>
        )}
      </div>

      <div className="border-b border-dashed border-black py-2">
        <div className="mb-1.5 flex justify-between border-b border-black pb-1 text-[10px] font-bold uppercase">
          <span className="flex-1">Item</span>
          <span className="w-8 text-center">Qty</span>
          <span className="w-16 text-right">Amt</span>
        </div>
        <div className="space-y-1.5">
          {order.items.map((item, idx) => (
            <div key={item.id || idx}>
              <div className="flex justify-between items-start gap-1">
                <span className="flex-1 font-semibold leading-tight">
                  {item.menuItem.name}
                </span>
                <span className="w-8 text-center tabular-nums">{item.quantity}</span>
                <span className="w-16 text-right tabular-nums font-semibold">
                  {fmtRs(item.totalPrice)}
                </span>
              </div>
              {(item.size?.label || (item.addons && item.addons.length > 0)) && (
                <p className="text-[9.5px] leading-tight text-neutral-700">
                  {[
                    item.size?.label ? `Size: ${item.size.label}` : "",
                    item.addons && item.addons.length > 0
                      ? `+${item.addons.map((a) => a.label).join(", ")}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                </p>
              )}
              <p className="text-[9.5px] text-neutral-700 tabular-nums">
                @ {fmtRs(item.unitPrice)} each
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="border-b-2 border-dashed border-black py-2 space-y-0.5 text-[10.5px]">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span className="tabular-nums">{fmtRs(order.subtotal)}</span>
        </div>
        {order.discountAmount > 0 && (
          <div className="flex justify-between">
            <span>
              Discount{order.coupon?.code ? ` (${order.coupon.code})` : ""}:
            </span>
            <span className="tabular-nums">-{fmtRs(order.discountAmount)}</span>
          </div>
        )}
        {order.taxAmount > 0 && (
          <div className="flex justify-between">
            <span>Tax:</span>
            <span className="tabular-nums">{fmtRs(order.taxAmount)}</span>
          </div>
        )}
        {order.deliveryFee > 0 && (
          <div className="flex justify-between">
            <span>Delivery Fee:</span>
            <span className="tabular-nums">{fmtRs(order.deliveryFee)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t border-black pt-1 text-[13px] font-black">
          <span>TOTAL:</span>
          <span className="tabular-nums">{fmtRs(order.totalAmount)}</span>
        </div>
      </div>

      <div className="border-b border-dashed border-black py-2 text-[10px] space-y-0.5">
        <div className="flex justify-between">
          <span>Payment:</span>
          <span className="font-bold uppercase">{order.paymentMethod}</span>
        </div>
        <div className="flex justify-between">
          <span>Status:</span>
          <span className="font-bold uppercase">{order.paymentStatus}</span>
        </div>
        {order.cashTendered != null && order.cashTendered > 0 && (
          <>
            <div className="flex justify-between">
              <span>Cash Tendered:</span>
              <span className="tabular-nums">{fmtRs(order.cashTendered)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Change Due:</span>
              <span className="tabular-nums">{fmtRs(order.changeDue ?? 0)}</span>
            </div>
          </>
        )}
      </div>

      {order.note && (
        <div className="border-b border-dashed border-black py-1.5 text-[10px]">
          <span className="font-bold">Note: </span>
          <span>{order.note}</span>
        </div>
      )}

      <div className="pt-2.5 text-center text-[10px] space-y-0.5">
        <p className="font-bold uppercase">Thank you for dining with us!</p>
        <p className="text-[9.5px]">Freshly baked in our wood-fired oven.</p>
        <p className="text-[9px] pt-1">Powered by {storeName} POS</p>
      </div>
    </div>
  );
}

interface ThermalReceiptModalProps {
  open: boolean;
  order: Order | null;
  settings?: StoreSettings | null;
  initialMode?: ReceiptMode;
  onClose: () => void;
  onNewOrder?: () => void;
}

export function ThermalReceiptModal({
  open,
  order,
  settings,
  initialMode = "customer",
  onClose,
  onNewOrder,
}: ThermalReceiptModalProps) {
  const [mode, setMode] = useState<ReceiptMode>(initialMode);

  return (
    <AnimatePresence>
      {open && order && (
        <motion.div
          key="thermal-receipt-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Receipt Preview"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-5 py-3.5 print:hidden">
              <div>
                <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                  Bill Preview — {order.orderNumber}
                </h2>
                <p className="text-[11px] text-[var(--admin-text-muted)]">
                  80mm thermal receipt &amp; kitchen ticket
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--admin-text-muted)] transition-colors hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
                aria-label="Close receipt preview"
              >
                <X className="h-4 w-4" />
              </motion.button>
            </div>

            <div className="flex gap-2 border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-2.5 print:hidden">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setMode("customer")}
                className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  mode === "customer"
                    ? "text-white"
                    : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)] hover:text-[var(--admin-text)]"
                }`}
              >
                {mode === "customer" && (
                  <motion.span
                    layoutId="receipt-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--admin-ember)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.65)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <ReceiptText className="h-3.5 w-3.5" />
                  Customer Bill
                </span>
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setMode("kot")}
                className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  mode === "kot"
                    ? "text-white"
                    : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface)] hover:text-[var(--admin-text)]"
                }`}
              >
                {mode === "kot" && (
                  <motion.span
                    layoutId="receipt-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--admin-ember)] shadow-[0_4px_14px_-4px_rgba(255,107,53,0.65)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <ChefHat className="h-3.5 w-3.5" />
                  Kitchen Ticket (KOT)
                </span>
              </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto bg-neutral-200 p-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  <ThermalReceiptContent order={order} settings={settings} mode={mode} />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3.5 print:hidden">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--admin-ember)] px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-95 hover:shadow-[0_6px_18px_-6px_rgba(255,107,53,0.7)]"
              >
                <Printer className="h-4 w-4" />
                Print {mode === "kot" ? "KOT" : "Bill"}
              </motion.button>
              {onNewOrder && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    onNewOrder();
                    onClose();
                  }}
                  className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--admin-text)] transition-colors hover:border-[var(--admin-ember)]/60 hover:bg-[var(--admin-surface-hover)]"
                >
                  New Bill
                </motion.button>
              )}
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onClose}
                className="rounded-xl border border-[var(--admin-border)] px-4 py-2.5 text-xs font-medium text-[var(--admin-text-muted)] transition-colors hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-text)]"
              >
                Done
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
