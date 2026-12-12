'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, Star, ShoppingBag, ShieldCheck, Truck } from 'lucide-react';
import { notFound } from 'next/navigation';
import { POLICIES } from '@/lib/policies';
import { waLink, shopeeLink } from '@/lib/links';
import { trackConversion } from '@/lib/analytics';
import { parseIdr } from '@/lib/pixels';
import { stripHtml } from '@/lib/utils';
import { ViewContentPing } from '@/components/ViewContentPing';

interface Product {
  id: string;
  name: string;
  price: string;
  originalPrice?: string;
  category?: string;
  rating?: number;
  reviews?: number;
  imageUrl: string;
  isBundle?: boolean;
  description?: string;
  shopeeUrl?: string | null;
}

const parseImageUrls = (url: string | undefined): string[] => {
  if (!url) return [];
  try {
    const urls = JSON.parse(url);
    if (Array.isArray(urls)) return urls;
  } catch (e) {
    //
  }
  return [url];
};

import DOMPurify from 'dompurify';

export default function ProductDetail({ slug, initialProduct }: { slug: string; initialProduct?: Product | null }) {
  const [product, setProduct] = useState<Product | null>(initialProduct ?? null);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState(false);
  const [sanitizedDescription, setSanitizedDescription] = useState<string>('');
  const [selectedImage, setSelectedImage] = useState<string>(() => parseImageUrls(initialProduct?.imageUrl)[0] || '');

  useEffect(() => {
    if (initialProduct) {
      if (initialProduct.description) {
        setSanitizedDescription(DOMPurify.sanitize(initialProduct.description));
      }
      setLoading(false);
      return;
    }

    const fetchProduct = async () => {
      try {
        // The server page passes initialProduct; without it, use the built-in catalog.
        const { products: fallbackProducts } = await import("@/app/data/products");
        const found = fallbackProducts.find((p: any) => p.id === slug);
        if (found) {
          setProduct(found as unknown as Product);
          if (found.description) {
            setSanitizedDescription(DOMPurify.sanitize(found.description));
          }
          const parsedImages = parseImageUrls(found.imageUrl);
          if (parsedImages.length > 0) {
            setSelectedImage(parsedImages[0]);
          }
        } else {
          setError(true);
        }
      } catch (err: any) {
        const errMsg = err?.message || err?.toString() || '';
        if (errMsg !== "Failed to fetch" && !errMsg.includes("Failed to fetch")) {
          console.error("Unexpected error fetching product detail:", err);
        }
        // Try fallback on catch
        try {
          const { products: fallbackProducts } = await import("@/app/data/products");
          const found = fallbackProducts.find((p: any) => p.id === slug);
          if (found) {
            setProduct(found as unknown as Product);
            if (found.description) {
              setSanitizedDescription(DOMPurify.sanitize(found.description));
            }
            const parsedImages = parseImageUrls(found.imageUrl);
            if (parsedImages.length > 0) {
              setSelectedImage(parsedImages[0]);
            }
          } else {
            setError(true);
          }
        } catch (_) {
          setError(true);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [slug, initialProduct]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
        <div className="w-32 h-6 bg-band rounded mb-8"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
          <div className="space-y-4">
            <div className="h-96 sm:h-[500px] bg-band rounded-3xl"></div>
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 sm:h-32 bg-band rounded-xl"></div>
              ))}
            </div>
          </div>
          <div className="flex flex-col space-y-6">
            <div className="h-12 bg-band rounded w-3/4"></div>
            <div className="flex gap-4">
              <div className="h-6 bg-band rounded w-24"></div>
              <div className="h-6 bg-band rounded w-24"></div>
            </div>
            <div className="h-10 bg-band rounded w-1/3"></div>
            <div className="space-y-4">
              <div className="h-4 bg-band rounded w-full"></div>
              <div className="h-4 bg-band rounded w-full"></div>
              <div className="h-4 bg-band rounded w-5/6"></div>
            </div>
            <div className="h-16 bg-band rounded-2xl w-full mt-8"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    notFound();
  }

  const productImages = parseImageUrls(product.imageUrl);

  const pixel = {
    contentId: product.id,
    contentName: product.name,
    contentType: 'product' as const,
    value: parseIdr(product.price),
  };

  // One column on phones, photo first, then the name, the price, one red
  // button (WhatsApp, where 80% of store orders come from) and Shopee as the
  // second choice. No entrance animation, no sticky bar, no carousel.
  return (
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-4 sm:px-6 sm:pt-8">
      <ViewContentPing contentId={product.id} contentName={product.name} contentType="product" value={parseIdr(product.price)} />
      <Link href="/toko" className="link inline-flex min-h-12 items-center gap-1 text-lg">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" /> Semua alat di toko
      </Link>

      <div className="mt-3 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div>
          <div className="plate relative aspect-[4/3] overflow-hidden lg:aspect-square">
            <Image
              src={selectedImage || productImages[0] || '/images/cece-wajah.webp'}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-6"
              referrerPolicy="no-referrer"
            />
          </div>
          {productImages.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
              {productImages.map((imgObj, i) => (
                <button
                  key={imgObj}
                  type="button"
                  onClick={() => setSelectedImage(imgObj)}
                  aria-label={`Lihat foto ${i + 1}`}
                  aria-pressed={selectedImage === imgObj}
                  className={`relative aspect-square overflow-hidden rounded-[10px] bg-white ${
                    selectedImage === imgObj ? 'border-[3px] border-ink' : 'border-2 border-line'
                  }`}
                >
                  <Image src={imgObj} alt="" fill sizes="96px" className="object-contain p-1.5" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-[2.375rem]">{product.name}</h1>
          {typeof product.rating === 'number' && (
            <p className="mt-2 flex items-center gap-1.5 text-lg">
              <Star className="h-5 w-5 fill-current text-ink" aria-hidden="true" />
              <strong>{product.rating}</strong> dari {product.reviews ?? 0} ulasan
            </p>
          )}
          <p className="mt-4">
            <span className="price-plate text-[1.75rem]">{product.price}</span>
          </p>

          <a
            href={waLink(`Halo Admin, saya mau beli ${product.name}`)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversion('whatsapp_open', undefined, pixel)}
            className="btn-primary mt-5 w-full"
          >
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Pesan lewat WhatsApp
          </a>
          <a
            href={shopeeLink(product.shopeeUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackConversion('shopee_open', undefined, pixel)}
            className="btn-secondary mt-3 w-full"
          >
            <ShoppingBag className="h-6 w-6 shrink-0" aria-hidden="true" />
            Beli di Shopee
          </a>

          <ul className="mt-6 space-y-3 text-lg">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-green" aria-hidden="true" />
              {POLICIES.PRODUCT_WARRANTY_SHORT}
            </li>
            <li className="flex items-start gap-3">
              <Truck className="mt-0.5 h-6 w-6 shrink-0 text-green" aria-hidden="true" />
              Bisa diambil di toko atau dikirim
            </li>
          </ul>

          <h2 className="mt-10 text-2xl font-extrabold">Tentang alat ini</h2>
          <div className="mt-3 text-lg leading-relaxed">
            {sanitizedDescription ? (
              <div dangerouslySetInnerHTML={{ __html: sanitizedDescription }} className="text-lg leading-relaxed [&_a]:underline [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mt-5 [&_h3]:font-extrabold [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p+p]:mt-3 [&_strong]:font-extrabold [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6" />
            ) : product.description ? (
              <p>{stripHtml(product.description)}</p>
            ) : (
              <p>Deskripsi belum ada. Tanya admin di WhatsApp untuk detailnya.</p>
            )}
          </div>

          <p className="mt-6 text-lg leading-relaxed">{POLICIES.PRODUCT_RETURN_SHORT}</p>
        </div>
      </div>
    </div>
  );
}
