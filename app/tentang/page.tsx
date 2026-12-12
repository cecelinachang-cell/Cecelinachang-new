import Image from 'next/image';
import Link from 'next/link';
import { Instagram } from 'lucide-react';
import { AskCeceButton } from '@/components/home/AskCeceButton';
import { STUDENTS_TOTAL } from '@/lib/course-stats';

// Cece's real photo (the same one the home page uses). The about_image
// setting still holds the cartoon avatar, which read as "not a real person"
// to the older buyers this page is for.
const CECE_PHOTO = '/images/uploads/settings/hero_image/migrated-0-1784362982350.webp';

export default function TentangPage() {
  const students = STUDENTS_TOTAL.toLocaleString('id-ID');

  return (
    <div className="pb-4">
      <section className="border-b-[3px] border-ink bg-band px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
        <div className="mx-auto grid max-w-5xl items-center gap-6 sm:grid-cols-[1fr_300px] sm:gap-10">
          <div>
            <h1 className="text-[2rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-[2.875rem]">
              Berawal dari dapur kecil, sekarang mengajar {students}+ murid
            </h1>
            <p className="mt-3 text-xl leading-relaxed">
              Halo, saya Lina. Guru masak dan baking dari Kota Tangerang. 18 tahun mengelola pabrik bakso, 1998 sampai 2016.
            </p>
          </div>
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-[18px] border-[3px] border-ink bg-white">
            <Image
              src={CECE_PHOTO}
              alt="Cece Lina Chang di dapurnya"
              fill
              priority
              sizes="300px"
              className="object-cover object-[50%_15%]"
            />
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-2xl px-4 pt-8 text-lg leading-relaxed sm:px-6 [&>p+p]:mt-4">
        <p>
          Semua berawal dari keinginan sederhana: membuatkan camilan yang enak untuk keluarga di rumah. Saya ingat betul,
          percobaan pertama saya membuat roti sobek berakhir dengan roti yang keras seperti batu.
        </p>
        <p>
          Tapi saya tidak menyerah. Saya terus mencoba, membaca, dan belajar dari berbagai sumber. Perlahan, roti yang keras
          mulai menjadi empuk. Bolu yang bantat mulai mengembang. Dan yang paling penting, senyum keluarga saat mencicipi
          hasilnya adalah bayaran yang tak ternilai.
        </p>
        <p>
          Dari situ, saya mulai membagikan resep dan tips baking di media sosial. Ternyata banyak ibu-ibu yang mengalami
          kesulitan yang sama dengan saya dulu: takut gagal, bingung memilih alat, atau merasa resep di internet terlalu rumit.
        </p>
        <p>
          Selain baking, saya punya pengalaman 18 tahun mengelola pabrik bakso, dari 1998 sampai 2016. Pengalaman di industri
          makanan inilah yang saya bawa ke setiap resep dan kelas, supaya hasilnya teruji, bukan coba-coba.
        </p>
        <figure className="!mt-6">
          <Image
            src="/images/pabrik-bakso-hasil.jpg"
            alt="Tumpukan bakso yang sudah dikemas dalam plastik di gudang pabrik bakso Cece"
            width={1400}
            height={786}
            sizes="(min-width: 672px) 640px, 100vw"
            className="h-auto w-full rounded-[18px] border-[3px] border-ink"
          />
          <figcaption className="mt-2 text-lg leading-relaxed">Bakso yang sudah dikemas, siap kirim, di pabrik bakso Cece. Foto asli.</figcaption>
        </figure>

        <h2 className="mt-10 text-[1.75rem] font-extrabold leading-tight">Misi saya</h2>
        <p className="mt-3">
          Saya ingin membuktikan bahwa <strong>siapa saja bisa masak dan baking</strong>. Tidak perlu dapur mewah atau alat
          mahal untuk memulai. Yang dibutuhkan hanya kemauan, resep yang tepat, dan sedikit kesabaran.
        </p>
        <p>
          Di website ini saya membuka kelas online dengan bahasa yang sederhana, supaya mudah dipahami pemula sekalipun. Alat
          yang saya rekomendasikan di toko adalah alat yang saya pakai sendiri.
        </p>

        <p className="mt-8">
          Resep dan video harian saya ada di Instagram{' '}
          <a href="https://instagram.com/cecelinachang" target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-12 items-center gap-1.5">
            <Instagram className="h-5 w-5" aria-hidden="true" />
            @cecelinachang
          </a>
          .
        </p>

        <section aria-labelledby="belajar-bareng" className="mt-10 border-t-[3px] border-ink pt-8">
          <h2 id="belajar-bareng" className="text-[1.75rem] font-extrabold leading-tight">
            Mau belajar bareng saya?
          </h2>
          <p className="mt-2">Pilih kelas yang kamu suka. Kalau ada yang bingung, tanya saja di WhatsApp.</p>
          <Link href="/kursus" className="btn-primary mt-5 w-full sm:w-auto sm:px-8">
            Lihat kelas Cece
          </Link>
          <div className="mt-3">
            <AskCeceButton message="Halo Cece, saya baru baca ceritanya, mau tanya soal kelas." />
          </div>
        </section>
      </article>
    </div>
  );
}
