"use client";

import { useAuth } from "@/lib/auth/useAuth";
import { User, ShoppingCart, Menu, X } from "lucide-react";
import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore } from "@/store/cartStore";

const emptySubscribe = () => () => {};

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/reservations", label: "Reservations" },
  { href: "/track", label: "Track Order" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { totalItems, toggleCart } = useCartStore();
  const { user, logout } = useAuth();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const count = mounted ? totalItems() : 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDarkHero = pathname === "/" || pathname === "/menu" || pathname === "/about";
  const solid = scrolled || !isDarkHero;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        solid
          ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-100 text-gray-900"
          : "bg-black/30 backdrop-blur-sm text-white"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="text-2xl">🍕</span>
            <span
              className={`text-xl font-black tracking-tight ${
                solid ? "text-gray-900" : "text-white"
              }`}
            >
              Pizza <span className="text-red-500">Town</span>
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-bold transition-colors whitespace-nowrap ${
                    active
                      ? "text-red-500"
                      : solid
                      ? "text-gray-600 hover:text-red-500"
                      : "text-white/90 hover:text-white"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {!user ? (
              <Link
                href="/login"
                className={`hidden md:inline-flex text-sm font-bold px-3 py-2 transition-colors ${
                  solid ? "text-gray-600 hover:text-red-500" : "text-white/90 hover:text-white"
                }`}
              >
                Login
              </Link>
            ) : (
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-colors ${
                    solid ? "text-gray-800 hover:bg-gray-100" : "text-white hover:bg-white/10"
                  }`}
                >
                  <User size={16} />
                  <span>{user.name.split(" ")[0]}</span>
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden text-sm text-gray-700"
                    >
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="block px-4 py-3 hover:bg-red-50 hover:text-red-600 font-semibold"
                      >
                        My Profile &amp; Orders
                      </Link>
                      {["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(user.role) && (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setProfileOpen(false)}
                          className="block px-4 py-3 hover:bg-red-50 text-red-600 font-bold"
                        >
                          Admin Dashboard
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setProfileOpen(false);
                        }}
                        className="w-full text-left px-4 py-3 text-red-500 hover:bg-red-50 font-semibold border-t border-gray-100"
                      >
                        Logout
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <button
              type="button"
              onClick={toggleCart}
              aria-label="Open cart"
              className={`relative p-2.5 rounded-full transition-colors ${
                solid
                  ? "bg-gray-100 text-gray-800 hover:bg-red-50 hover:text-red-500"
                  : "bg-white/15 text-white hover:bg-white/25"
              }`}
            >
              <ShoppingCart size={18} />
              {count > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>

            <Link
              href="/menu"
              className="hidden sm:inline-flex bg-gradient-to-r from-red-500 to-orange-500 text-white px-5 py-2.5 rounded-full text-sm font-bold hover:shadow-lg hover:shadow-red-500/30 transition-all"
            >
              Order Now
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className={`lg:hidden p-2 rounded-xl ${
                solid ? "text-gray-800 hover:bg-gray-100" : "text-white hover:bg-white/10"
              }`}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="lg:hidden bg-white text-gray-900 border-t border-gray-100 shadow-xl px-4 py-4 space-y-1"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-4 py-2.5 rounded-xl text-sm font-bold ${
                  pathname === link.href ? "bg-red-50 text-red-500" : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-gray-100 flex gap-2">
              {!user ? (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-700"
                >
                  Login
                </Link>
              ) : (
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-700"
                >
                  Profile
                </Link>
              )}
              <Link
                href="/menu"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 rounded-xl bg-gradient-to-r from-red-500 to-orange-500 text-white text-sm font-bold"
              >
                Order Now
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
