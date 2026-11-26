"use client";
import { useAuth } from "@/lib/auth/useAuth";
import { User, ShoppingCart, Menu, X, Phone } from "lucide-react";
import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore } from "@/store/cartStore";

const emptySubscribe = () => () => {};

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
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  const isDarkHeroPage =
    pathname === "/" || pathname === "/menu" || pathname === "/about";
  const solid = scrolled || !isDarkHeroPage;

  const links = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/reservations", label: "Reservations" },
    { href: "/track", label: "Track Order" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        solid
          ? "bg-white/95 backdrop-blur-md shadow-lg shadow-black/5"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link href="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-500 rounded-xl flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
              <span className="text-white text-xl">🍕</span>
            </div>
            <div className="hidden sm:block">
              <p
                className={`font-black text-lg leading-none whitespace-nowrap ${
                  solid ? "text-gray-900" : "text-white"
                }`}
              >
                Pizza Town
              </p>
              <p
                className={`text-xs font-medium ${
                  solid ? "text-red-500" : "text-red-300"
                }`}
              >
                Sukkur
              </p>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-6">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap shrink-0 text-sm font-semibold transition-colors hover:text-red-500 ${
                  pathname === l.href
                    ? "text-red-500"
                    : solid
                    ? "text-gray-700"
                    : "text-white/90"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="tel:+923315633133"
              className={`hidden md:flex whitespace-nowrap items-center gap-2 text-sm font-semibold px-4 py-2 rounded-full border transition-all hover:scale-105 ${
                solid
                  ? "border-red-200 text-red-600 hover:bg-red-50"
                  : "border-white/30 text-white hover:bg-white/10"
              }`}
            >
              <Phone size={14} />
              Call Now
            </a>

            {!user ? (
              <>
                <Link
                  href="/login"
                  className={`hidden md:flex whitespace-nowrap px-4 py-2 rounded-full text-sm font-semibold transition ${
                    solid
                      ? "text-gray-700 hover:text-red-500"
                      : "text-white hover:text-red-300"
                  }`}
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="hidden md:flex whitespace-nowrap bg-red-500 hover:bg-red-600 text-white px-5 py-2 rounded-full text-sm font-semibold transition-all hover:scale-105"
                >
                  Join Us
                </Link>
              </>
            ) : (
              <div className="relative hidden md:block">
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-full hover:bg-red-600 whitespace-nowrap text-sm font-semibold"
                >
                  <User size={16} />
                  {user.name.split(" ")[0]}
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="absolute right-0 mt-3 w-56 bg-white rounded-2xl shadow-xl border overflow-hidden text-sm text-gray-800"
                    >
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="block px-5 py-3 hover:bg-gray-50 font-medium"
                      >
                        My Profile &amp; Orders
                      </Link>
                      <Link
                        href="/reservations"
                        onClick={() => setProfileOpen(false)}
                        className="block px-5 py-3 hover:bg-gray-50 font-medium"
                      >
                        Table Reservations
                      </Link>
                      {["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(user.role) && (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setProfileOpen(false)}
                          className="block px-5 py-3 hover:bg-gray-50 font-semibold text-red-600"
                        >
                          Admin Dashboard
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          logout();
                          setProfileOpen(false);
                        }}
                        className="w-full text-left px-5 py-3 text-red-500 hover:bg-red-50 font-medium border-t border-gray-100"
                      >
                        Logout
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <button
              onClick={toggleCart}
              className="relative flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-4 py-2.5 rounded-full font-semibold text-sm transition-all hover:scale-105 active:scale-95 shadow-md shadow-red-500/30 whitespace-nowrap"
            >
              <ShoppingCart size={16} />
              <span className="hidden sm:inline">Cart</span>

              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute -top-1.5 -right-1.5 bg-yellow-400 text-gray-900 text-xs font-black w-5 h-5 rounded-full flex items-center justify-center"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className={`lg:hidden p-2 rounded-lg transition-colors ${
                solid
                  ? "text-gray-700 hover:bg-gray-100"
                  : "text-white hover:bg-white/10"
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
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-white border-t border-gray-100 shadow-xl"
          >
            <div className="px-4 py-4 flex flex-col gap-1">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-gray-700 font-semibold py-3 px-4 rounded-xl hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                  {l.label}
                </Link>
              ))}
              {!user ? (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-gray-700 font-semibold py-3 px-4 rounded-xl hover:bg-red-50"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="bg-red-500 text-white text-center py-3 rounded-xl font-semibold"
                  >
                    Join Us
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="text-gray-700 font-semibold py-3 px-4 rounded-xl hover:bg-red-50"
                  >
                    My Profile &amp; Orders
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="text-left text-red-500 font-semibold py-3 px-4 rounded-xl hover:bg-red-50"
                  >
                    Logout
                  </button>
                </>
              )}
              <a
                href="tel:+923315633133"
                className="flex items-center gap-2 text-red-600 font-semibold py-3 px-4 rounded-xl hover:bg-red-50 transition-colors mt-1"
              >
                <Phone size={16} />
                +92 331 5633133
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
