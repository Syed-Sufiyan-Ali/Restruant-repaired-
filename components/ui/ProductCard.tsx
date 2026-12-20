"use client";

import Image from "next/image";
import { Plus, Flame, Star } from "lucide-react";
import { Product } from "@/types";

interface Props {
  product: Product;
  onClick: (p: Product) => void;
  index?: number;
}

export default function ProductCard({ product, onClick }: Props) {
  return (
    <div
      onClick={() => onClick(product)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(product);
        }
      }}
      className="group bg-white rounded-3xl overflow-hidden border border-gray-100 hover:border-red-200 hover:shadow-xl hover:shadow-red-500/10 transition-all cursor-pointer flex flex-col"
    >
      <div className="relative h-48 overflow-hidden bg-gray-100">
        <Image
          src={product.image || "/placeholder.png"}
          alt={product.name}
          fill
          unoptimized
          className="object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {product.tag && (
          <span
            className={`absolute top-3 left-3 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide flex items-center gap-1 ${
              product.tag === "spicy"
                ? "bg-red-500 text-white"
                : product.tag === "bestseller"
                ? "bg-amber-400 text-gray-900"
                : "bg-orange-500 text-white"
            }`}
          >
            {product.tag === "spicy" ? <Flame size={11} /> : <Star size={11} />}
            {product.tag}
          </span>
        )}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-bold text-gray-900 text-base group-hover:text-red-500 transition-colors line-clamp-1">
          {product.name}
        </h3>
        <p className="text-gray-400 text-xs mt-1 line-clamp-2 flex-1 leading-relaxed">
          {product.description}
        </p>
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-50">
          <span className="font-black text-red-500 text-lg">
            Rs. {product.basePrice.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClick(product);
            }}
            className="w-10 h-10 bg-red-500 hover:bg-red-600 text-white rounded-xl flex items-center justify-center transition-colors shadow-md shadow-red-500/20"
            aria-label={`Customize ${product.name}`}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
