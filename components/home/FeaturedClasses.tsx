import Image from 'next/image';
import Link from 'next/link';
import { Quote } from 'lucide-react';
import type { Course } from '@/lib/courses';
import { showStudents } from '@/lib/course-stats';

/**
 * Cece's two signature classes, each told as a short story before the rest
 * of the list. Every line is a fact Cece says in the class video (captions of
 * the Dec 2026 edits) or in copy she has already approved on the site:
 * 18 years of a bakso factory, 1998–2016; the lapis legit recipe handed down
 * from her husband's grandmother. Don't add a number or claim that isn't there.
 */
const STORIES: {
  slug: string;
  button: string;
  quote: string;
  story: string;
  photoAlt: string;
  extra?: { src: string; alt: string; caption: string; width: number; height: number };
}[] = [
  {
    slug: 'bakso-sapi-premium',
    button: 'Lihat Kelas Bakso',
    quote: 'Resep ini adalah resep yang sudah Cece pelajari selama 18 tahun.',
    story:
      'Dari 1998 sampai 2016, dapur Cece adalah pabrik bakso. Setiap hari Cece menjaga suhu daging, lama menguleni, dan panas air rebusan. Pabriknya sudah tutup, tapi ilmunya Cece turunkan di kelas ini: bakso halus, bakso urat, dan bakso tahu, cukup pakai chopper di dapur rumah.',
    photoAlt: 'Semangkuk bakso sapi buatan Cece dengan bakso tahu, kuah bening, dan daun bawang',
    extra: {
      src: '/images/pabrik-bakso-pengemasan.jpg',
      alt: 'Ruang pengemasan di pabrik bakso Cece: meja stainless, mesin pres plastik, dan tumpukan bakso yang sudah dikemas',
      caption: 'Ruang pengemasan di pabrik bakso Cece. Foto asli.',
      width: 1400,
      height: 786,
    },
  },
  {
    slug: 'lapis-legit',
    button: 'Lihat Kelas Lapis Legit',
    quote: 'Lapis legit ini resep dari neneknya Koko, turun ke mamanya Koko, dan sekarang turun ke Cece.',
    story:
      'Lapis legit selalu ada di meja waktu Lebaran, Imlek, dan Natal. Di kelas ini Cece tunjukkan selapis demi selapis: mengocok telur dan butter, memanggang tiap lapis, sampai memotongnya keesokan hari supaya lapisannya rapi.',
    photoAlt: 'Lapis legit utuh buatan Cece di atas papan emas, lapisannya terlihat dari samping',
  },
];

export function FeaturedClasses({ courses }: { courses: Course[] }) {
  const items = STORIES.flatMap((s) => {
    const course = courses.find((c) => c.slug === s.slug);
    return course ? [{ ...s, course }] : [];
  });
  if (items.length === 0) return null;

  return (
    <div className="space-y-12">
      {items.map(({ course, button, quote, story, photoAlt, extra }, i) => (
        <article key={course.slug} className={i > 0 ? 'border-t-[3px] border-ink pt-12' : undefined}>
          <Link href={`/kursus/${course.slug}`} className="block overflow-hidden rounded-[14px] border-[3px] border-ink bg-band">
            <Image
              src={course.imageUrl}
              alt={photoAlt}
              width={1200}
              height={800}
              priority={i === 0}
              sizes="(max-width: 704px) 100vw, 672px"
              className="aspect-[3/2] h-auto w-full object-cover"
            />
          </Link>
          <h3 className="mt-5 text-[1.625rem] font-extrabold leading-tight text-balance sm:text-[1.875rem]">
            {course.title}
          </h3>
          <blockquote className="mt-4 flex gap-3">
            <Quote className="mt-1 h-7 w-7 shrink-0 text-ink-soft" strokeWidth={2.5} aria-hidden="true" />
            <div>
              <p className="text-[1.375rem] font-bold leading-snug text-balance">{quote}</p>
              <footer className="mt-1 text-lg text-ink-soft">Cece, di video kelasnya</footer>
            </div>
          </blockquote>
          <p className="mt-4 max-w-[62ch] text-xl leading-relaxed">{story}</p>
          {extra && (
            <figure className="mt-5">
              <Image
                src={extra.src}
                alt={extra.alt}
                width={extra.width}
                height={extra.height}
                sizes="(max-width: 704px) 100vw, 672px"
                className="h-auto w-full rounded-[12px] border-2 border-ink"
              />
              <figcaption className="mt-2 text-lg leading-relaxed text-ink-soft">{extra.caption}</figcaption>
            </figure>
          )}
          <p className="figures mt-5 text-xl font-bold">
            {course.price}
            {showStudents(course.students) && (
              <span className="font-normal text-ink-soft"> · {course.students.toLocaleString('id-ID')} murid</span>
            )}
          </p>
          <Link href={`/kursus/${course.slug}`} className="btn-secondary mt-4 w-full sm:w-auto">
            {button}
          </Link>
        </article>
      ))}
    </div>
  );
}

/** Slugs told as stories above, so the plain list below can leave them out. */
export const FEATURED_SLUGS = STORIES.map((s) => s.slug);
