"use client";

import { useMemo, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { normalizeCategory } from "@/lib/categories";
import ProductCard from "@/components/ProductCard";
import type { Product } from "@/lib/products";

const PAGE_SIZE = 12;

// Plain Indonesian names for catalogue categories stored in English.
const CATEGORY_LABELS: Record<string, string> = {
  "Pots & Pans": "Panci & wajan",
  Servingware: "Alat saji",
  Stove: "Kompor",
  Grill: "Panggangan",
};
const labelOf = (category: string) => CATEGORY_LABELS[category] ?? category;

/**
 * Client island for /toko's interactive bits (category filter + "Muat lagi"
 * pagination). `products` arrives already fetched by the server component
 * (app/toko/page.tsx) so this never re-fetches on mount -- that would defeat
 * the SSR the split exists for.
 */
export default function TokoCatalog({ products }: { products: Product[] }) {
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Categories ordered by how many products they hold. Only the five biggest
  // show at first: sixteen buttons before the first product read as a
  // marketplace to older buyers.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      const normalized = normalizeCategory(p.category);
      if (normalized) counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    });
    return ["Semua", ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)];
  }, [products]);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const FIRST_CATEGORIES = 6; // "Semua" + five
  const shownCategories =
    showAllCategories || categories.length <= FIRST_CATEGORIES + 1
      ? categories
      : categories.slice(0, FIRST_CATEGORIES).concat(
          categories.slice(FIRST_CATEGORIES).includes(selectedCategory) ? [selectedCategory] : [],
        );

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "Semua") return products;
    return products.filter((p) => normalizeCategory(p.category) === selectedCategory);
  }, [products, selectedCategory]);

  const visibleProducts = filteredProducts.slice(0, visibleCount);

  function selectCategory(category: string) {
    setSelectedCategory(category);
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <>
      {/* Category buttons: they wrap onto new lines instead of scrolling
          sideways, and the chosen one turns navy with a tick. */}
      <div role="group" aria-label="Pilih jenis alat" className="mb-8 flex flex-wrap gap-2.5">
        {shownCategories.map((category) => {
          const chosen = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => selectCategory(category)}
              aria-pressed={chosen}
              className={`inline-flex min-h-12 items-center gap-1.5 rounded-[12px] border-[3px] px-4 text-lg font-bold ${
                chosen ? "border-ink bg-ink text-white" : "border-ink bg-white text-ink hover:bg-band"
              }`}
            >
              {chosen && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}
              {labelOf(category)}
            </button>
          );
        })}
        {shownCategories.length < categories.length && (
          <button
            type="button"
            onClick={() => setShowAllCategories(true)}
            className="inline-flex min-h-12 items-center px-2 text-lg font-bold underline decoration-2 underline-offset-[0.2em]"
          >
            Jenis lainnya ({categories.length - shownCategories.length})
          </button>
        )}
      </div>

      {/* Product Grid */}
      {filteredProducts.length > 0 ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          {visibleCount < filteredProducts.length && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="btn-secondary w-full sm:w-auto"
              >
                Lihat {Math.min(PAGE_SIZE, filteredProducts.length - visibleCount)} produk lagi
              </button>
              <p className="mt-2 text-lg">
                Menampilkan {visibleProducts.length} dari {filteredProducts.length} produk
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="plate p-6">
          <ShoppingBag className="h-10 w-10 text-ink" aria-hidden="true" />
          <h2 className="mt-3 text-2xl font-extrabold">Belum ada produk</h2>
          <p className="mt-2 text-lg">
            {selectedCategory === "Semua"
              ? "Produk sedang diperbarui. Kembali lagi sebentar lagi, ya."
              : `Belum ada produk di kategori "${labelOf(selectedCategory)}".`}
          </p>
          {selectedCategory !== "Semua" && (
            <button
              onClick={() => selectCategory("Semua")}
              type="button"
              className="btn-secondary mt-5 w-full sm:w-auto"
            >
              Lihat semua produk
            </button>
          )}
        </div>
      )}
    </>
  );
}
