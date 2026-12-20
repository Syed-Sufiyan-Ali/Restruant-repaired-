"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Phone, MapPin, Clock, Star, Flame } from "lucide-react";
import {
  deals,
  products as fallbackProducts,
  categories as fallbackCategories,
} from "@/lib/data";
import {
  fetchPublicCategories,
  fetchPublicMenuItems,
  fetchPublicSettings,
} from "@/lib/firebase/storefront-service";
import ProductCard from "@/components/ui/ProductCard";
import ProductModal from "@/components/modals/ProductModal";
import { Product } from "@/types";

export default function HomePage() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [categories, setCategories] = useState(fallbackCategories);
  const [announcement, setAnnouncement] = useState(
    "Free home delivery on orders above Rs. 500 — Call 0331-5633133"
  );

  useEffect(() => {
    let active = true;
    async function loadData() {
      try {
        const [items, cats, settings] = await Promise.all([
          fetchPublicMenuItems(),
          fetchPublicCategories(),
          fetchPublicSettings(),
        ]);
        if (!active) return;
        if (items.length > 0) setProducts(items);
        if (cats.length > 0) setCategories(cats);
        if (settings.announcementBanner) setAnnouncement(settings.announcementBanner);
      } catch {
        // Keep fallback data
      }
    }
    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const popular = products.filter((p) => p.tag === "bestseller" || p.tag === "new" || p.tag === "spicy").slice(0, 6);

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="relative min-h-[82vh] flex items-center overflow-hidden bg-gray-900 pt-20">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1513104890138-7c749659a591?w=1400&q=80"
            alt="Pizza Town Sukkur"
            fill
            unoptimized
            priority
            className="object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/30" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl"
          >
            <p className="inline-flex items-center gap-2 bg-red-500/20 border border-red-400/30 text-red-300 text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-5">
              <Flame size={14} /> Est. 2012 · Sukkur
            </p>
            <h1 className="text-4xl sm:text-6xl font-black text-white leading-tight mb-5">
              Sukkur&apos;s Favourite{" "}
              <span className="bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">
                Pizza Town
              </span>
            </h1>
            <p className="text-gray-200 text-lg mb-8 leading-relaxed">
              16 signature pizza flavours, juicy loaded burgers, crispy wings, and unbeatable family deals — delivered fresh and hot across Sukkur.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/menu"
                className="bg-gradient-to-r from-red-500 to-orange-500 text-white px-8 py-4 rounded-2xl font-bold text-base hover:shadow-xl hover:shadow-red-500/30 transition-all hover:scale-105 inline-flex items-center gap-2"
              >
                Order Now <ArrowRight size={18} />
              </Link>
              <Link
                href="/reservations"
                className="bg-white/10 backdrop-blur-sm border border-white/25 text-white px-7 py-4 rounded-2xl font-bold text-base hover:bg-white/20 transition-colors"
              >
                Reserve a Table
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 mt-10 text-sm text-gray-300">
              <span className="flex items-center gap-1.5">
                <Star size={15} className="text-amber-400 fill-amber-400" />
                4.8/5 (3,400+ Reviews)
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={15} className="text-red-400" />
                30–45 min delivery
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin size={15} className="text-red-400" />
                Military Road, Sukkur
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Announcement Banner */}
      {announcement && (
        <div className="bg-gradient-to-r from-red-500 to-orange-500 text-white text-center py-2.5 px-4 text-xs sm:text-sm font-bold">
          {announcement}
        </div>
      )}

      {/* Categories */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-red-500 font-bold text-xs uppercase tracking-widest mb-1">Browse</p>
              <h2 className="text-3xl font-black text-gray-900">Categories</h2>
            </div>
            <Link href="/menu" className="text-sm font-bold text-red-500 hover:text-red-600">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/menu?category=${cat.id}`}
                className="group bg-white rounded-2xl p-5 border border-gray-100 hover:border-red-200 hover:shadow-lg transition-all text-center"
              >
                <span className="text-4xl block mb-2">{cat.icon}</span>
                <p className="font-bold text-gray-900 group-hover:text-red-500 transition-colors">
                  {cat.name}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">{cat.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Items */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-red-500 font-bold text-xs uppercase tracking-widest mb-1">Menu</p>
              <h2 className="text-3xl font-black text-gray-900">Popular Dishes</h2>
            </div>
            <Link href="/menu" className="text-sm font-bold text-red-500 hover:text-red-600">
              Full Menu →
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {(popular.length > 0 ? popular : products.slice(0, 6)).map((p, i) => (
              <ProductCard key={p.id} product={p} onClick={setSelectedProduct} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* Deals */}
      <section className="py-16 bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-red-400 font-bold text-xs uppercase tracking-widest mb-1">Hot Offers</p>
              <h2 className="text-3xl font-black text-white">Special Deals</h2>
            </div>
            <Link href="/menu?category=deals" className="text-sm font-bold text-orange-400 hover:text-orange-300">
              All Deals →
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden flex flex-col"
              >
                <div className="relative h-40">
                  <Image
                    src={deal.image}
                    alt={deal.title}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                  <span className="absolute top-3 left-3 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full">
                    {deal.badge}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="font-bold text-lg text-white">{deal.title}</h3>
                  <p className="text-xs text-gray-400 mt-1 flex-1">{deal.description}</p>
                  <div className="flex items-baseline gap-2 mt-4">
                    <span className="text-xl font-black text-orange-400">
                      Rs. {deal.salePrice.toLocaleString()}
                    </span>
                    <span className="text-xs text-gray-500 line-through">
                      Rs. {deal.originalPrice.toLocaleString()}
                    </span>
                  </div>
                  <Link
                    href="/menu?category=deals"
                    className="mt-4 w-full text-center bg-gradient-to-r from-red-500 to-orange-500 text-white py-2.5 rounded-xl text-sm font-bold hover:opacity-95 transition-opacity"
                  >
                    Order Deal
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16 bg-gradient-to-r from-red-500 to-orange-500 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-black mb-4">Hungry? We Deliver Free Across Sukkur!</h2>
          <p className="text-red-100 mb-8">Call us directly or order online in seconds.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/menu"
              className="bg-white text-red-600 px-8 py-3.5 rounded-2xl font-bold hover:bg-gray-100 transition-colors inline-flex items-center gap-2"
            >
              Browse Menu <ArrowRight size={18} />
            </Link>
            <a
              href="tel:+923315633133"
              className="bg-black/20 border border-white/30 text-white px-8 py-3.5 rounded-2xl font-bold hover:bg-black/30 transition-colors inline-flex items-center gap-2"
            >
              <Phone size={18} /> 0331-5633133
            </a>
          </div>
        </div>
      </section>

      <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
