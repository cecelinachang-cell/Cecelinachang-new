"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { productPublicPath } from "@/lib/productSlug";
import type { Product } from "@/lib/products";

// Re-exported so existing `import { type Product } from '@/components/ProductCard'`
// call sites keep working; the canonical definition now lives in lib/products.ts
// (a server-safe module) so app/toko/page.tsx can import the type without pulling
// this 'use client' file's runtime into a server component.
export type { Product };

const parseImageUrls = (url: string | undefined): string[] => {
  if (!url) return [];
  try {
    const urls = JSON.parse(url);
    if (Array.isArray(urls)) return urls;
  } catch {
    //
  }
  return [url];
};

/**
 * One product as a row: photo, full name (never cut off), price, one worded
 * link to the product page (which has the WhatsApp and Shopee buttons). A two-column grid of small cards squeezed the names into
 * two lines and the buttons into "WA" and "S...", which older buyers could
 * not read.
 */
export default function ProductCard({ product }: { product: Product }) {
  const href = productPublicPath(product);
  const image = parseImageUrls(product.imageUrl)[0];

  return (
    <Link href={href} className="plate flex gap-4 p-3 no-underline hover:bg-band sm:p-4">
      <span className="relative block h-28 w-28 shrink-0 overflow-hidden rounded-[10px] border-2 border-ink bg-white sm:h-32 sm:w-32">
        {image && <Image src={image} alt="" fill sizes="128px" className="object-contain p-1" referrerPolicy="no-referrer" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        <span className="text-xl font-extrabold leading-snug">{product.name}</span>
        <span className="figures text-lg font-bold">{product.price}</span>
        <span className="inline-flex items-center gap-1 text-lg font-bold underline decoration-2 underline-offset-[0.2em]">
          Lihat detail
          <ChevronRight className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}
