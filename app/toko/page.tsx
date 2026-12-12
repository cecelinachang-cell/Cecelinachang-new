import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { pageSocialMetadata } from "@/lib/seo";
import Faq from "@/components/Faq";
import { faqs } from "@/app/data/faq";
import { POLICIES } from "@/lib/policies";
import { waLink } from "@/lib/links";
import { STORE } from "@/lib/localStore";
import { getAllProducts } from "@/lib/products";
import TokoCatalog from "@/components/toko/TokoCatalog";

export const revalidate = 60;

const TITLE = "Toko Alat Baking Signora | Cece Lina Chang";
const DESCRIPTION =
  "Toko peralatan masak dan alat baking Signora di Kota Tangerang. Mixer, oven, panci, dan perlengkapan yang Cece pakai sendiri. Bisa lihat unit atau dikirim.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/toko",
  },
  ...pageSocialMetadata(TITLE, DESCRIPTION, "/toko"),
};

export default async function TokoPage() {
  const products = await getAllProducts();

  return (
    <div className="pb-4">
      <section className="border-b-[3px] border-ink bg-band px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] sm:text-[2.875rem]">Toko alat masak Cece</h1>
          <p className="mt-3 max-w-[44ch] text-xl leading-relaxed">
            Alat yang Cece pakai di video kelas. Tokonya di {STORE.city}: boleh datang melihat unitnya, atau kami kirim ke
            rumahmu.
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-lg">
            <li><Link href="/toko/oven" className="link">Oven</Link></li>
            <li><Link href="/toko/signora" className="link">Signora</Link></li>
            <li><Link href="/toko/peralatan-masak" className="link">Peralatan masak</Link></li>
            <li><a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer" className="link">Lokasi toko di peta</a></li>
          </ul>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        <TokoCatalog products={products} />

        <div className="plate mt-12 p-5 sm:p-6">
          <h2 className="text-2xl font-extrabold leading-tight">Bingung pilih alat?</h2>
          <p className="mt-2 text-lg leading-relaxed">
            Ceritakan mau masak apa dan untuk berapa orang. Admin bantu pilihkan alat yang cocok, gratis.
          </p>
          <a
            href={waLink("Halo Admin, saya butuh rekomendasi alat masak")}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary mt-4 w-full sm:w-auto"
          >
            <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
            Tanya admin di WhatsApp
          </a>
        </div>
      </div>

      <Faq items={faqs.filter((f) => f.category === "shipping" || f.a === POLICIES.PRODUCT_RETURN)} />
    </div>
  );
}
