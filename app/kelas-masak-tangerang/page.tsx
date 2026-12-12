import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin, MessageCircle } from 'lucide-react';
import Faq from '@/components/Faq';
import JsonLd from '@/components/seo/JsonLd';
import PageIntro from '@/components/local/PageIntro';
import { ClassRow } from '@/components/kelas/ClassRow';
import { getAllCourses } from '@/lib/courses';
import { waLink } from '@/lib/links';
import { localPageJsonLd, STORE } from '@/lib/localStore';

export const revalidate = 60;

const PATH = '/kelas-masak-tangerang';
const TITLE = 'Kelas Masak Tangerang';
const DESCRIPTION =
  'Kelas masak di Tangerang bareng Cece Lina Chang. Belajar online dari rumah, atau praktik langsung di toko Kota Tangerang. Bakso, dimsum, sampai kue.';

const CRUMBS = [
  { name: 'Beranda', path: '/' },
  { name: 'Kursus', path: '/kursus' },
  { name: 'Kelas Masak Tangerang', path: PATH },
];

const FAQS = [
  {
    q: 'Kelasnya online atau datang ke Tangerang?',
    a: 'Dua-duanya. Kelas online ditonton dari rumah, aksesnya seumur hidup, dan kamu tetap bisa tanya Cece. Kelas offline praktiknya di CeceLinaChang Store, Jl. Pulau Dewa I No.26, Kelapa Indah, Kota Tangerang. Grupnya kecil. Tanggal berikutnya ditanya lewat WhatsApp karena kuotanya sedikit.',
  },
  {
    q: 'Pemula yang belum pernah jualan bisa ikut?',
    a: 'Bisa. Materinya mulai dari dasar: takaran, suhu, dan urutan masak. Kamu nggak perlu sudah punya usaha.',
  },
  {
    q: 'Kelas apa yang ada?',
    a: 'Ada kelas gurih seperti bakso sapi, fu kian, go hiong roll, dan otak-otak. Ada juga kelas kue: lapis legit, ogura, sponge, dan meat pie.',
  },
  {
    q: 'Setelah daftar, videonya dikirim ke mana?',
    a: 'Setelah pembayaran, link videonya dikirim ke email kamu. Aksesnya seumur hidup dan bisa diulang. Kalau ada yang bingung, tanya langsung ke Cece.',
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | Cece Lina Chang`,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: {
    title: `${TITLE} | Cece Lina Chang`,
    description: DESCRIPTION,
    url: PATH,
    locale: 'id_ID',
    type: 'website',
  },
};

export default async function CookingClassPage() {
  const courses = await getAllCourses();
  const ordered = [...courses].sort((a, b) => Number(Boolean(b.isSignature)) - Number(Boolean(a.isSignature)));

  return (
    <div className="mx-auto max-w-5xl px-4 pb-4 pt-6 sm:px-6 sm:pt-10">
      <JsonLd
        data={localPageJsonLd({
          path: PATH,
          title: TITLE,
          description: DESCRIPTION,
          crumbs: CRUMBS,
          faqs: FAQS,
        })}
      />
      <PageIntro
        crumbs={CRUMBS}
        title="Kelas Masak di Tangerang"
        note="dari rumah juga bisa, kalau mau praktik silakan datang"
        lede="Kamu bisa belajar masak bareng Cece dari rumah di Tangerang, atau datang praktik di tokonya. Kelas online-nya bakso, dimsum, dan kue, dengan video yang boleh diulang dan tanya langsung. Kelas offline-nya di toko, grupnya kecil."
      />

      <aside className="plate mb-10 p-5 sm:mb-14 sm:p-6">
        <h2 className="flex items-start gap-2 text-2xl font-extrabold leading-tight">
          <MapPin className="mt-0.5 h-7 w-7 shrink-0" aria-hidden="true" />
          Praktik di {STORE.name}
        </h2>
        <div className="text-lg leading-relaxed">
          <div>
            <p className="mt-2">
              <a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer" className="link font-normal">
                {STORE.addressLine}
              </a>
            </p>
            <p className="mt-2">
              Sabtu 10.00–13.30. Minggu tutup. Tanggal kelasnya tidak dipasang di sini karena kuotanya cepat penuh. Tanya yang
              masih kosong, nanti Cece kabari.
            </p>
          </div>
        </div>
        <a
          href={waLink('Halo Cece, saya di Tangerang dan mau tanya jadwal kelas masak offline.')}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary mt-5 w-full"
        >
          <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
          Tanya jadwal kelas
        </a>
      </aside>

      <section className="mb-4">
        <h2 className="text-[1.75rem] font-extrabold leading-tight">Kelas online yang bisa langsung kamu ikuti</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed">
          Kamu nonton dari rumah, aksesnya seumur hidup, dan tetap bisa tanya Cece kalau ada langkah yang nyangkut.
        </p>
        {ordered.length > 0 ? (
          <ul className="mt-6 grid gap-4 lg:grid-cols-2">
            {ordered.map((course) => (
              <ClassRow key={course.id} course={course} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-lg">
            Daftar kelasnya ada di <Link href="/kursus" className="link">halaman kelas</Link>.
          </p>
        )}
      </section>

      <p className="mt-8 text-lg">
        Butuh alatnya juga? Lihat{' '}
        <Link href="/toko/peralatan-masak" className="link">
          peralatan masak
        </Link>{' '}
        dan{' '}
        <Link href="/toko/oven" className="link">
          oven
        </Link>{' '}
        di toko yang sama.
      </p>

      <Faq items={FAQS} title="Yang sering ditanya soal kelas" />
    </div>
  );
}
