import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import Faq from "@/components/Faq";
import { getAllCourses } from "@/lib/courses";
import { ClassBundles } from "@/components/ClassBundles";
import { saleClassBundles } from "@/lib/bundles";
import { ClassRow } from "@/components/kelas/ClassRow";
import { FeaturedClasses, FEATURED_SLUGS } from "@/components/home/FeaturedClasses";
import { OfferPopup } from "@/components/home/OfferPopup";
import { buildOfferPopup } from "@/lib/offer-popup";
import { StudentMessages } from "@/components/kelas/StudentMessages";
import { STORE } from "@/lib/localStore";

export const revalidate = 60;

/**
 * Home: the teacher first, then Bakso and Lapis Legit told as stories
 * (components/home/FeaturedClasses.tsx), then the other classes in one plain list.
 *
 * Research rulebook (CLC-System/elder-web-research-2026-12-11.md): a real
 * face and a named person build trust before anything is sold; one red
 * button; no carousel (the old sideways class scroller hid 6 of 8 classes);
 * no sticky bar; every class reachable in one scroll.
 */
const CECE_PHOTO = "/images/uploads/settings/hero_image/migrated-0-1784362982350.webp";

const HOW = [
  { title: "Pilih kelasnya", body: "Lihat foto, harga, dan isi kelasnya. Bingung pilih yang mana? Tanya Cece." },
  { title: "Bayar", body: "Isi nama, nomor WhatsApp, dan Gmail. Bayar pakai QRIS, e-wallet, atau transfer bank." },
  { title: "Tonton di HP", body: "Link kelas masuk ke Gmail kamu. Tonton kapan saja, boleh diulang, dan tanya Cece kalau bingung." },
];

const h2 = "text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em] text-balance sm:text-[2rem]";

export default async function Home() {
  const courses = await getAllCourses();
  const others = courses.filter((c) => !FEATURED_SLUGS.includes(c.slug));

  return (
    <div className="pb-4">
      {/* The teacher, by name and face, with the one green button. */}
      <section className="border-b-[3px] border-ink bg-band px-4 pb-8 pt-5 sm:px-6 sm:pb-12 sm:pt-10">
        <div className="mx-auto grid max-w-5xl items-center gap-6 sm:grid-cols-[1fr_auto] sm:gap-10">
          <div className="flex gap-4 sm:block">
            <Image
              src={CECE_PHOTO}
              alt="Foto Cece Lina Chang"
              width={800}
              height={1200}
              priority
              sizes="(max-width: 640px) 112px, 0px"
              className="h-auto w-28 shrink-0 self-start rounded-[14px] border-[3px] border-ink sm:hidden"
            />
            <div className="min-w-0">
              <h1 className="text-[1.875rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-[2.875rem]">
                Belajar masak dan baking bareng Cece, dari rumah
              </h1>
              <p className="mt-3 flex items-center gap-2 text-lg font-bold text-green">
                <Check className="h-6 w-6 shrink-0" strokeWidth={3} aria-hidden="true" />
                Ribuan ibu-ibu sudah belajar dengan Cece
              </p>
            </div>
          </div>
          <Image
            src={CECE_PHOTO}
            alt="Foto Cece Lina Chang"
            width={800}
            height={1200}
            priority
            sizes="(min-width: 640px) 300px, 0px"
            className="row-span-3 hidden h-auto w-[300px] rounded-[18px] border-[3px] border-ink sm:col-start-2 sm:row-start-1 sm:block"
          />
          <div className="sm:col-start-1">
            <p className="max-w-[38ch] text-xl leading-relaxed">
              Kelas video yang ditonton di HP. Cece jelaskan pelan-pelan, langkah demi langkah. Boleh diulang kapan saja,
              dan kamu bisa tanya Cece lewat WhatsApp.
            </p>
            <a href="#kelas" className="btn-primary mt-6 w-full sm:w-auto">
              Lihat kelas Cece
            </a>
          </div>
        </div>
      </section>

      <section id="kelas" className="scroll-mt-4 px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Dua kelas andalan Cece</h2>
          <p className="mb-6 mt-2 text-lg leading-relaxed">
            Sekali bayar, akses seumur hidup. Ditonton di HP, boleh diulang kapan saja.
          </p>
          <FeaturedClasses courses={courses} />
          <OfferPopup offer={buildOfferPopup(courses)} />

          <h2 className={`${h2} mt-14`}>Kelas lainnya</h2>
          <p className="mt-2 text-lg leading-relaxed">Ketuk kelasnya untuk melihat isi, harga, dan cara daftar.</p>
          <ul className="mt-6 space-y-4">
            {others.map((course) => (
              <ClassRow key={course.slug} course={course} />
            ))}
          </ul>
        </div>
      </section>

      {/* Class bundles (lib/bundles.ts); nothing renders while they are off sale. */}
      <ClassBundles bundles={saleClassBundles(courses)} />

      <section className="mt-12 border-y-[3px] border-ink bg-band px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Cara belajar dengan Cece</h2>
          <ol className="mt-6 space-y-6">
            {HOW.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span
                  className="figures flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-extrabold text-white"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <div className="pt-1">
                  <h3 className="text-xl font-extrabold leading-snug">
                    <span className="sr-only">Langkah {i + 1}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-1 text-lg leading-relaxed">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 pt-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Kata murid Cece</h2>
          <p className="mb-5 mt-2 text-lg leading-relaxed">Pesan asli di WhatsApp Cece. Ketuk gambarnya untuk melihat pesan aslinya.</p>
          <StudentMessages />
        </div>
      </section>

      <section className="px-4 pt-12 sm:px-6">
        <div className="plate mx-auto max-w-2xl p-5 sm:p-6">
          <h2 className="text-2xl font-extrabold leading-tight">Toko alat masak Cece</h2>
          <p className="mt-2 text-lg leading-relaxed">
            Oven, mixer, presto, dan alat baking yang Cece pakai. Tokonya di {STORE.city}, bisa juga dikirim ke luar kota.
          </p>
          <Link href="/toko" className="btn-secondary mt-4 w-full sm:w-auto">
            Lihat toko
          </Link>
          <p className="mt-4 text-lg">
            Mau belajar langsung di dapur Cece?{" "}
            <Link href="/kelas-masak-tangerang" className="link">
              Kelas langsung di Tangerang
            </Link>
          </p>
        </div>
      </section>

      <Faq categories={["course", "refund"]} />
    </div>
  );
}
