"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LogOut, Mail, RefreshCw, ShieldAlert } from "lucide-react";
import { useAdminAuth, useAdminTheme, useSidebarCollapsed } from "@/lib/admin/hooks";
import { ensureCatalogSeeded } from "@/lib/firebase/seed-catalog";
import { AdminNavbar } from "../navbar/AdminNavbar";
import { AdminSidebar } from "../sidebar/AdminSidebar";
import { LoadingScreen } from "./LoadingScreen";

interface AdminShellProps {
  children: React.ReactNode;
}

/**
 * Composes the protected admin layout: Firebase auth + admin verification guard,
 * idempotent catalog seeding, collapsible sidebar, top navbar, and page content.
 */
export function AdminShell({ children }: AdminShellProps) {
  const {
    user,
    isLoading,
    isAuthenticated,
    emailVerified,
    resendVerificationEmail,
    reloadVerification,
    logout,
  } = useAdminAuth();
  const { theme } = useAdminTheme();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [catalogReady, setCatalogReady] = useState(false);
  const seededForUid = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user || !emailVerified) return;
    if (seededForUid.current === user.id) {
      setCatalogReady(true);
      return;
    }
    seededForUid.current = user.id;
    let active = true;
    ensureCatalogSeeded()
      .catch((err) => {
        console.warn("Catalog seed check failed:", err);
      })
      .finally(() => {
        if (active) setCatalogReady(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user, emailVerified]);

  if (isLoading) return <LoadingScreen />;

  if (!isAuthenticated || !user) return null;

  if (!emailVerified) {
    async function handleSend() {
      setSending(true);
      setNotice(null);
      const res = await resendVerificationEmail();
      setNotice({ type: res.success ? "success" : "error", text: res.message });
      setSending(false);
    }

    async function handleCheck() {
      setChecking(true);
      setNotice(null);
      try {
        const verified = await reloadVerification();
        if (!verified) {
          setNotice({
            type: "error",
            text: "Email is still unverified. Click the verification link sent to your inbox first.",
          });
        }
      } catch {
        setNotice({ type: "error", text: "Unable to refresh verification status." });
      } finally {
        setChecking(false);
      }
    }

    return (
      <div
        className={`admin-root ${theme === "light" ? "theme-light" : ""} flex min-h-screen items-center justify-center bg-[var(--admin-bg)] px-4 font-[family-name:var(--font-admin-body)] text-[var(--admin-text)]`}
      >
        <div className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-7 shadow-2xl">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[var(--admin-text)]">
            Verify Admin Email Address
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--admin-text-muted)]">
            You are signed in as admin <strong className="text-[var(--admin-text)]">{user.email}</strong>.
            Security rules require email verification before accessing store data and admin controls.
          </p>

          {notice && (
            <div
              className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                notice.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-red-500/30 bg-red-500/10 text-red-400"
              }`}
            >
              {notice.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />}
              <span>{notice.text}</span>
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={handleSend}
              disabled={sending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--admin-ember)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {sending ? "Sending Email..." : "Send Verification Email"}
            </button>
            <button
              type="button"
              onClick={handleCheck}
              disabled={checking}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-4 py-2.5 text-sm font-semibold text-[var(--admin-text)] transition hover:bg-[var(--admin-surface-hover)] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
              {checking ? "Checking Status..." : "I've Verified — Refresh"}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-[var(--admin-text-muted)] transition hover:text-[var(--admin-text)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!catalogReady) return <LoadingScreen />;

  return (
    <div
      className={`admin-root ${theme === "light" ? "theme-light" : ""} flex min-h-screen bg-[var(--admin-bg)] font-[family-name:var(--font-admin-body)] text-[var(--admin-text)]`}
    >
      <AdminSidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        role={user.role}
        onLogout={() => void logout()}
      />
      <div className="flex min-h-screen flex-1 flex-col">
        <AdminNavbar
          user={user}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onLogout={() => void logout()}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
