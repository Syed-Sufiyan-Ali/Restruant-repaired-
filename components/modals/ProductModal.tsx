"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Minus, ShoppingCart, Star, Flame, MessageSquare } from "lucide-react";
import Image from "next/image";
import { getToken } from "@/lib/auth/auth-storage";
import { useAuth } from "@/lib/auth/useAuth";
import { Product } from "@/types";
import { useCartStore } from "@/store/cartStore";
import { useCart } from "@/lib/cart/cart-context";

interface Props {
  product: Product | null;
  onClose: () => void;
}

interface ReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user?: { name: string };
}

export default function ProductModal({ product, onClose }: Props) {
  return (
    <AnimatePresence>
      {product && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 40 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <ProductModalContent key={product.id} product={product} onClose={onClose} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ProductModalContent({ product, onClose }: { product: Product; onClose: () => void }) {
  const [selectedSize, setSelectedSize] = useState(0);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [adding, setAdding] = useState(false);

  // Reviews
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [avgRating, setAvgRating] = useState<{ avg: number | null; count: number } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const { addItem } = useCartStore();
  const { refreshCart } = useCart();
  const { user } = useAuth();

  const refreshReviews = useCallback(async (menuItemId: string) => {
    try {
      const res = await fetch(`/api/reviews?menuItemId=${encodeURIComponent(menuItemId)}`);
      const json = await res.json();
      if (json.success) {
        setReviews(json.data.reviews ?? []);
        setAvgRating(json.data.avgRating ?? null);
      }
    } catch {
      setReviews([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?menuItemId=${encodeURIComponent(product.id)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.success) {
          setReviews(json.data.reviews ?? []);
          setAvgRating(json.data.avgRating ?? null);
        }
      })
      .catch(() => {
        if (active) setReviews([]);
      });
    return () => {
      active = false;
    };
  }, [product.id]);

  const sizes = product.sizes && product.sizes.length > 0 ? product.sizes : undefined;
  const activeSize = sizes ? sizes[selectedSize] ?? sizes[0] : undefined;
  const sizePrice = (activeSize ? activeSize.price : 0) + (product.basePrice || 0);
  const extrasPrice = selectedExtras.reduce((sum, id) => {
    const extra = product.extras?.find((e) => e.id === id);
    return sum + (extra?.price || 0);
  }, 0);
  const unitPrice = sizePrice + extrasPrice;
  const total = unitPrice * qty;

  const toggleExtra = (id: string) =>
    setSelectedExtras((prev) =>
      prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]
    );

  const handleAdd = async () => {
    setFeedback(null);
    const size = activeSize ?? {
      id: null,
      label: "Standard",
      price: 0,
      serves: "",
    };
    const extras = selectedExtras
      .map((id) => product.extras?.find((ex) => ex.id === id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .map((e) => ({ id: e.id, label: e.label, price: e.price }));

    const token = getToken();
    setAdding(true);

    if (user && token) {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            menuItemId: product.id,
            sizeId: size.id ?? undefined,
            addonIds: extras.map((e) => e.id),
            quantity: qty,
          }),
        });
        const json = await res.json();
        setAdding(false);
        if (!res.ok) {
          setFeedback({ type: "error", text: json.message || "Failed to add item." });
          return;
        }
        await refreshCart();
      } catch {
        setAdding(false);
        setFeedback({ type: "error", text: "Network error adding item." });
        return;
      }
    } else {
      addItem({
        id: `${product.id}-${size.label}-${selectedExtras.sort().join("-")}`,
        productId: product.id,
        name: product.name,
        image: product.image,
        sizeId: size.id ?? null,
        size: size.label,
        sizePrice: size.price + product.basePrice,
        extras,
        quantity: qty,
        totalPrice: total,
      });
      setAdding(false);
    }

    onClose();
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) {
      setReviewNotice({ type: "error", text: "Please login to post a review." });
      return;
    }
    setReviewSubmitting(true);
    setReviewNotice(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          menuItemId: product.id,
          rating: reviewRating,
          comment: reviewComment.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReviewNotice({
          type: "error",
          text: json.message || "Could not submit review.",
        });
      } else {
        setReviewNotice({
          type: "success",
          text: "Review submitted! It will appear once approved.",
        });
        setReviewComment("");
        refreshReviews(product.id);
      }
    } catch {
      setReviewNotice({ type: "error", text: "Network error submitting review." });
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="bg-white w-full max-w-lg max-h-[95vh] sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
              <div className="relative h-56 sm:h-64 flex-shrink-0">
                <Image
                  src={product.image || "/placeholder.png"}
                  alt={product.name}
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                {product.tag && (
                  <span className="absolute top-4 left-4 bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wide flex items-center gap-1">
                    {product.tag === "spicy" ? <Flame size={12} /> : <Star size={12} />}
                    {product.tag}
                  </span>
                )}
                <button
                  onClick={onClose}
                  className="absolute top-4 right-4 bg-black/40 backdrop-blur-sm text-white p-2 rounded-full hover:bg-black/60 transition-colors"
                >
                  <X size={18} />
                </button>
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
                  <h2 className="text-white font-black text-2xl">{product.name}</h2>
                  {avgRating && avgRating.count > 0 && avgRating.avg && (
                    <span className="bg-black/50 backdrop-blur-sm text-amber-300 text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0">
                      <Star size={12} className="fill-amber-300" />
                      {avgRating.avg.toFixed(1)} ({avgRating.count})
                    </span>
                  )}
                </div>
              </div>

              <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
                <p className="text-gray-500 text-sm leading-relaxed">{product.description}</p>

                {product.ingredients && product.ingredients.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                      Ingredients
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="text-xs bg-gray-100 text-gray-600 px-3 py-1 rounded-full font-medium"
                        >
                          {ing}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {sizes && (
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                      Select Size
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {sizes.map((size, i) => (
                        <button
                          key={size.label}
                          onClick={() => setSelectedSize(i)}
                          className={`relative p-3 rounded-2xl border-2 text-center transition-all ${
                            selectedSize === i
                              ? "border-red-500 bg-red-50"
                              : "border-gray-200 hover:border-red-200"
                          }`}
                        >
                          {selectedSize === i && (
                            <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                              <span className="text-white text-xs font-bold">✓</span>
                            </span>
                          )}
                          <p
                            className={`font-bold text-sm ${
                              selectedSize === i ? "text-red-600" : "text-gray-700"
                            }`}
                          >
                            {size.label}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">{size.serves}</p>
                          <p
                            className={`text-sm font-bold mt-1 ${
                              selectedSize === i ? "text-red-500" : "text-gray-600"
                            }`}
                          >
                            Rs. {(product.basePrice + size.price).toLocaleString()}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {product.extras && product.extras.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                      Add Extras
                    </p>
                    <div className="space-y-2">
                      {product.extras.map((extra) => {
                        const checked = selectedExtras.includes(extra.id);
                        return (
                          <button
                            key={extra.id}
                            onClick={() => toggleExtra(extra.id)}
                            className={`w-full flex items-center justify-between p-3.5 rounded-xl border-2 transition-all ${
                              checked
                                ? "border-red-500 bg-red-50"
                                : "border-gray-200 hover:border-red-200"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                                  checked ? "bg-red-500 border-red-500" : "border-gray-300"
                                }`}
                              >
                                {checked && (
                                  <span className="text-white text-xs font-bold">✓</span>
                                )}
                              </div>
                              <span
                                className={`font-semibold text-sm ${
                                  checked ? "text-red-700" : "text-gray-700"
                                }`}
                              >
                                {extra.label}
                              </span>
                            </div>
                            <span
                              className={`font-bold text-sm ${
                                checked ? "text-red-500" : "text-gray-400"
                              }`}
                            >
                              +Rs. {extra.price}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Customer Reviews */}
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                      <MessageSquare size={12} /> Customer Reviews
                    </p>
                    <span className="text-xs text-gray-400">
                      {avgRating?.count ?? reviews.length} review
                      {(avgRating?.count ?? reviews.length) === 1 ? "" : "s"}
                    </span>
                  </div>

                  {reviews.length === 0 ? (
                    <p className="text-xs text-gray-400">
                      No approved reviews yet for this item.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
                      {reviews.slice(0, 4).map((r) => (
                        <div
                          key={r.id}
                          className="rounded-xl bg-gray-50 border border-gray-100 p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-800">
                              {r.user?.name ?? "Customer"}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, idx) => (
                                <Star
                                  key={idx}
                                  size={11}
                                  className={
                                    idx < r.rating
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-gray-300"
                                  }
                                />
                              ))}
                            </div>
                          </div>
                          {r.comment && <p className="text-xs text-gray-600">{r.comment}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {user && (
                    <form
                      onSubmit={handleSubmitReview}
                      className="rounded-2xl bg-gray-50 border border-gray-100 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-700">Rate this dish</span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              className="p-0.5"
                            >
                              <Star
                                size={15}
                                className={
                                  star <= reviewRating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-gray-300"
                                }
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share your experience (optional)"
                        maxLength={500}
                        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs outline-none focus:border-red-400"
                      />
                      {reviewNotice && (
                        <p
                          className={`text-xs font-medium ${
                            reviewNotice.type === "error" ? "text-red-500" : "text-green-600"
                          }`}
                        >
                          {reviewNotice.text}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={reviewSubmitting}
                        className="text-xs font-bold bg-gray-900 text-white px-3.5 py-2 rounded-xl hover:bg-gray-800 disabled:opacity-60"
                      >
                        {reviewSubmitting ? "Submitting..." : "Submit Review"}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="px-6 py-5 border-t border-gray-100 flex-shrink-0">
                {feedback && (
                  <p
                    className={`mb-3 text-xs font-semibold ${
                      feedback.type === "error" ? "text-red-500" : "text-green-600"
                    }`}
                  >
                    {feedback.text}
                  </p>
                )}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setQty(Math.max(1, qty - 1))}
                      className="w-10 h-10 rounded-xl border-2 border-gray-200 flex items-center justify-center hover:border-red-300 transition-colors"
                    >
                      <Minus size={16} />
                    </button>
                    <span className="font-black text-xl w-6 text-center">{qty}</span>
                    <button
                      onClick={() => setQty(qty + 1)}
                      className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center text-white hover:bg-red-600 transition-colors"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400">Total</p>
                    <p className="font-black text-2xl text-red-500">
                      Rs. {total.toLocaleString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleAdd}
                  disabled={adding}
                  className="w-full bg-gradient-to-r from-red-500 to-orange-500 text-white py-4 rounded-2xl font-bold text-base hover:shadow-lg hover:shadow-red-500/30 transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  <ShoppingCart size={18} />
                  {adding ? "Adding..." : `Add to Cart — Rs. ${total.toLocaleString()}`}
                </button>
              </div>
            </div>
  );
}
