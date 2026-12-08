"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { isAdminUserRole } from "@/lib/auth/auth-context";
import { useAuth } from "@/lib/auth/useAuth";
import type { AdminMeResponse } from "./api";
import { LOGIN_ROUTE, SIDEBAR_STORAGE_KEY, THEME_STORAGE_KEY, type AdminRole } from "./constants";

export type AdminUser = AdminMeResponse;

function normalizeAdminRole(role: string): AdminRole {
  if (role === "SUPER_ADMIN" || role === "ADMIN" || role === "MANAGER") {
    return role;
  }
  return "ADMIN";
}

/**
 * Protects everything under app/admin using Firebase Authentication state
 * and Firestore admin verification.
 */
export function useAdminAuth() {
  const router = useRouter();
  const {
    user,
    loading,
    logout: firebaseLogout,
    resendVerificationEmail,
    reloadVerification,
  } = useAuth();

  const isAdmin = isAdminUserRole(user);

  const adminUser = useMemo<AdminUser | null>(() => {
    if (!user || !isAdmin) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: normalizeAdminRole(user.role),
    };
  }, [user, isAdmin]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(LOGIN_ROUTE);
    } else if (!isAdmin) {
      router.replace("/");
    }
  }, [loading, user, isAdmin, router]);

  const logout = useCallback(async () => {
    await firebaseLogout();
    router.replace(LOGIN_ROUTE);
  }, [firebaseLogout, router]);

  return {
    user: adminUser,
    isLoading: loading,
    isAuthenticated: !loading && Boolean(adminUser),
    emailVerified: Boolean(user?.emailVerified),
    resendVerificationEmail,
    reloadVerification,
    logout,
  };
}

function subscribeStorageEvent(eventName: string) {
  return (callback: () => void) => {
    const onStorage = () => callback();
    window.addEventListener("storage", onStorage);
    window.addEventListener(eventName, onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(eventName, onStorage);
    };
  };
}

const subscribeTheme = subscribeStorageEvent("admin-theme-change");
const subscribeSidebar = subscribeStorageEvent("admin-sidebar-change");

export function useAdminTheme() {
  const theme = useSyncExternalStore<"dark" | "light">(
    subscribeTheme,
    () => {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      return stored === "light" ? "light" : "dark";
    },
    () => "dark"
  );

  const toggleTheme = useCallback(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    const next = stored === "light" ? "dark" : "light";
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    window.dispatchEvent(new Event("admin-theme-change"));
  }, []);

  return { theme, toggleTheme };
}

export function useSidebarCollapsed(): [boolean, (updater: boolean | ((v: boolean) => boolean)) => void] {
  const collapsed = useSyncExternalStore<boolean>(
    subscribeSidebar,
    () => window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true",
    () => false
  );

  const setCollapsed = useCallback((updater: boolean | ((v: boolean) => boolean)) => {
    const prev = window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    const next = typeof updater === "function" ? updater(prev) : updater;
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    window.dispatchEvent(new Event("admin-sidebar-change"));
  }, []);

  return [collapsed, setCollapsed];
}

export function useIsMobile(breakpoint = 1024): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      const query = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
      query.addEventListener("change", callback);
      return () => query.removeEventListener("change", callback);
    },
    [breakpoint]
  );

  return useSyncExternalStore<boolean>(
    subscribe,
    () => window.matchMedia(`(max-width: ${breakpoint - 1}px)`).matches,
    () => false
  );
}
