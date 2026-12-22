import Image from 'next/image';
import Link from 'next/link';
import { Check, PlayCircle } from 'lucide-react';
import { watchOnSiteHref } from '@/lib/members/ready';
import type { Course } from '@/lib/courses';
import {
  activeAssurances,
  activeBonus,
  getLandingCopy,
  hasPlainPage,
  isShortLanding,
  type LandingCopy,
  type ShortLandingCopy,
} from '@/app/data/landing-pages';
import { activeBatch, BATCH_BAR_LABEL, BATCH_TITLE, batchPayLabel, withBatch } from '@/app/data/bakso-batch';
import { POLICIES } from '@/lib/policies';
import { ownCheckoutSteps, usesOwnCheckout } from '@/lib/ownCheckout';
import { parseIdr } from '@/lib/pixels';
import { showStudents, STUDENTS_TOTAL } from '@/lib/course-stats';
import { stripHtml } from '@/lib/utils';
import { STORE } from '@/lib/localStore';
import { ViewContentPing } from '@/components/ViewContentPing';
import { ScrollDepthPing } from '@/components/landing/ScrollDepthPing';
import { PayNowCta } from '@/components/landing/PayNowCta';
import { WhatsAppAsk } from '@/components/landing/WhatsAppAsk';
import { BonusBox, GuaranteeBox, OfferShortLines } from '@/components/landing/OfferExtras';
import { BatchSteps } from '@/components/landing/BatchSteps';
import { SelfHostedPreview } from '@/components/landing/SelfHostedPreview';
import { StudentMessages } from '@/components/kelas/StudentMessages';
import { STUDENT_TESTIMONIALS } from '@/app/data/student-testimonials';
import { StickyQuizBar } from '@/components/landing/StickyQuizBar';
import { ClassRow } from '@/components/kelas/ClassRow';

/**
 * One page per class (replaces /kursus/[slug] and the /lp/* landing pages).
 *
 * Built to the research rulebook for buyers over 40
 * (CLC-System/elder-web-research-2026-12-11.md): one column, 19px text,
 * the price and the one green button inside the first screen, proof right
 * under it, then the course-page order buyers know (what you get, what is
 * taught, a preview, how to sign up, the teacher, questions), and the
 * price and button once more at the end. No carousels, no pop-ups, nothing
 * floating.
 */

const DEFAULT_INCLUDES = [
  'Video kelas lengkap dari Cece, ditonton di HP atau laptop',
  'Boleh ditonton berulang kali, akses seumur hidup',
  'Boleh tanya Cece lewat WhatsApp kalau bingung',
];

const DEFAULT_STEPS = [
  'Ketuk "Bayar Sekarang". Isi nama, nomor WhatsApp, dan alamat Gmail kamu (yang belakangnya @gmail.com).',
  'Pilih cara bayar: QRIS, e-wallet, atau transfer bank. Total bayarnya terlihat sebelum kamu bayar.',
  'Setelah bayar, kelasnya langsung bisa ditonton di website ini, di menu Kelas Saya. Tonton kapan saja.',
];

const DEFAULT_FAQ = [
  {
    question: 'Videonya ditonton di mana?',
    answer: 'Di HP, tablet, atau laptop. Setelah bayar, link kelasnya dikirim ke Gmail kamu. Kalau bingung membukanya, chat Cece, nanti dibantu.',
  },
  {
    question: 'Bisa ditonton berulang kali?',
    answer: 'Bisa. Akses seumur hidup. Putar ulang bagian yang sulit sebanyak yang kamu mau.',
  },
  {
    question: 'Saya belum pernah bikin ini. Bisa ikut?',
    answer: 'Bisa. Cece menjelaskan dari awal, langkah demi langkah. Kalau ada yang belum jelas, tanya Cece di WhatsApp.',
  },
];

const h2 = 'text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em] text-balance sm:text-[2rem]';

function firstSentence(html: string): string {
  const text = stripHtml(html);
  const m = /^(.{40,220}?[.!?])(\s|$)/.exec(text);
  return m ? m[1] : text.slice(0, 200);
}

export async function ClassPage({ course, others }: { course: Course; others: Course[] }) {
  const baseCopy = getLandingCopy(course.slug);
  // A dated practice batch (Bakso only) changes the copy while its sign-up is open.
  const batch = activeBatch(course.slug);
  const copy = hasPlainPage(baseCopy) ? withBatch(baseCopy, batch) : baseCopy;
  const payLabel = batch ? batchPayLabel(batch) : 'Bayar Sekarang';
  const full: LandingCopy | null = copy && !isShortLanding(copy) ? copy : null;
  const short: ShortLandingCopy | null = copy && isShortLanding(copy) ? copy : null;

  const lead = full?.plain?.what ?? copy?.subhook ?? firstSentence(course.description);
  const priceNote = full?.plain?.priceNote ?? 'Sekali bayar. Akses seumur hidup.';
  const hasOwnMessages =
    (copy?.testimonials?.length ?? 0) > 0 || STUDENT_TESTIMONIALS.some((t) => t.courseSlug === course.slug);
  const includes = copy?.offerIncludes?.length ? copy.offerIncludes : DEFAULT_INCLUDES;
  const pageSteps = full?.plain?.steps ?? short?.heroSteps ?? DEFAULT_STEPS;
  // On our own order page a class that plays on the website takes any email, so the Gmail and Drive steps go.
  const playsOnSite = usesOwnCheckout(course.slug) && Boolean(watchOnSiteHref(course.slug));
  const steps = usesOwnCheckout(course.slug) ? ownCheckoutSteps(pageSteps, playsOnSite, payLabel) : pageSteps;
  const stepsHelp = playsOnSite ? 'Bingung caranya? Ketuk "Tanya Cece", nanti dibantu lewat WhatsApp.' : copy?.heroStepsHelp;
  const bonus = activeBonus(full?.bonus);
  const assurances = activeAssurances(full?.assurances);
  const guarantee = full?.guarantee;
  const trustLine = full?.heroTrustLine;

  const faqSource = full?.plain
    ? full.plain.faqQuestions.flatMap((q) => full.faq.filter((item) => item.question === q))
    : copy?.faq.slice(0, 5) ?? DEFAULT_FAQ;
  const faq = [
    ...faqSource,
    {
      question: 'Kalau sudah bayar, bisa minta uang kembali?',
      answer: guarantee
        ? [guarantee.body, ...assurances.filter((a) => a.body).map((a) => a.body)].join(' ')
        : POLICIES.COURSE_REFUND,
    },
  ];

  const cta = { courseSlug: course.slug, courseTitle: course.title, price: course.price };

  return (
    <div>
      <ViewContentPing contentId={course.slug} contentName={course.title} contentType="course" value={parseIdr(course.price)} />
      <ScrollDepthPing contentId={course.slug} />
      {/* Phone: the price and pay button follow the reader once the first one scrolls away. */}
      <StickyQuizBar price={course.price} courseSlug={course.slug} courseTitle={course.title} payLabel={batch ? BATCH_BAR_LABEL : undefined} />

      {/* First screen: the dish, the name, the price, the one green button. */}
      <section id="lp-hero" className="px-4 pb-10 pt-3 sm:px-6 sm:pt-8">
        <div className="mx-auto max-w-2xl">
          <article className="plate overflow-hidden">
            <div className="relative aspect-[2/1] border-b-[3px] border-ink bg-band">
              <Image
                src={course.imageUrl}
                alt={`Hasil ${course.title}`}
                fill
                priority
                sizes="(max-width: 672px) 100vw, 672px"
                className="object-cover"
              />
            </div>
            <div className="p-4 sm:p-6">
              <h1 className="text-[1.875rem] font-extrabold leading-[1.15] tracking-[-0.015em] text-balance sm:text-[2.375rem]">
                {batch ? BATCH_TITLE : course.title}
              </h1>
              {batch && <p className="mt-1 text-2xl font-extrabold">{batch.name}</p>}
              {showStudents(course.students) && (
                <p className="mt-2 flex items-center gap-2 text-lg font-bold text-green">
                  <Check className="h-6 w-6 shrink-0" strokeWidth={3} aria-hidden="true" />
                  {course.students.toLocaleString('id-ID')} murid sudah ikut
                </p>
              )}

              {course.duration && (
                <p className="mt-2 flex items-center gap-2 text-lg">
                  <PlayCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                  {batch ? `${course.title}, video ditonton di HP` : `Kelas video ${course.duration}, ditonton di HP`}
                </p>
              )}

              <p className="mt-4">
                <span className="price-plate text-[1.75rem]">{course.price}</span>
              </p>
              <PayNowCta {...cta} label={payLabel} className="mt-4 w-full" />
              <p className="mt-2 text-lg">{priceNote}</p>
              <WhatsAppAsk {...cta} variant="link" label="Tanya Cece di WhatsApp" className="mt-1" />
            </div>
          </article>

          <p className="mt-6 max-w-[40ch] text-lg leading-relaxed">{lead}</p>
          {trustLine && <p className="mt-3 max-w-[40ch] text-lg leading-relaxed">{trustLine}</p>}
          {trustLine && /pabrik bakso/i.test(trustLine) && (
            <figure className="mt-4">
              <Image
                src="/images/pabrik-bakso-pengemasan.jpg"
                alt="Ruang pengemasan di pabrik bakso Cece: meja stainless, mesin pres plastik, dan tumpukan bakso yang sudah dikemas"
                width={1400}
                height={786}
                sizes="(min-width: 672px) 640px, 100vw"
                className="h-auto w-full rounded-[18px] border-[3px] border-ink"
              />
              <figcaption className="mt-2 text-lg leading-relaxed">Ruang pengemasan di pabrik bakso Cece. Foto asli.</figcaption>
            </figure>
          )}
          <OfferShortLines guarantee={guarantee} bonus={bonus} className="mt-5 space-y-3" />
          {batch && <BatchSteps batch={batch} headingClass={h2} className="mt-10" />}
        </div>
      </section>

      <section className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          {hasOwnMessages ? (
            <>
              <h2 className={h2}>Kata murid yang sudah praktik</h2>
              <p className="mb-5 mt-2 text-lg leading-relaxed">Pesan asli di WhatsApp Cece. Ketuk gambarnya untuk melihat pesan aslinya.</p>
            </>
          ) : (
            <>
              <h2 className={h2}>Kata murid Cece di kelas lain</h2>
              <p className="mb-5 mt-2 text-lg leading-relaxed">
                Kelas ini belum punya pesan murid di sini. Ini pesan asli dari murid kelas Cece yang lain, di WhatsApp Cece.
              </p>
            </>
          )}
          <StudentMessages courseSlug={course.slug} shots={copy?.testimonials ?? []} />
        </div>
      </section>

      <section className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Yang kamu dapat</h2>
          <ul className="mt-4 space-y-3">
            {includes.map((item) => (
              <li key={item} className="flex items-start gap-3 text-lg leading-relaxed">
                <Check className="mt-1 h-6 w-6 shrink-0 text-green" strokeWidth={3} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          {assurances.length > 0 && (
            <>
              <h3 className="mt-8 text-xl font-extrabold">Bantuan dari Cece</h3>
              <OfferShortLines bonus={null} assurances={assurances} className="mt-3 space-y-3" />
            </>
          )}
          {bonus && <BonusBox bonus={bonus} size="lg" className="mt-6" />}
          {guarantee && <GuaranteeBox guarantee={guarantee} size="lg" className="mt-5" />}
          {/* A pay button where the offer has just been read, not only at the top and the bottom. */}
          <PayNowCta {...cta} label={payLabel} className="mt-6 w-full" />

          {course.benefits.length > 0 && (
            <>
              <h2 className={`mt-12 ${h2}`}>Yang diajarkan di video</h2>
              <ul className="mt-4 space-y-3">
                {course.benefits.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-lg leading-relaxed">
                    <span className="mt-[0.6em] h-2.5 w-2.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      {copy?.previewVideo && (
        <section className="px-4 pb-12 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <h2 className={h2}>Kenalan dulu sama Cece</h2>
            <p className="mb-5 mt-2 text-lg leading-relaxed">Video pendek, ada suaranya. Ketuk untuk memutar.</p>
            <SelfHostedPreview video={copy.previewVideo} title={`Cuplikan ${course.title}`} courseSlug={course.slug} />
          </div>
        </section>
      )}

      <section className="border-y-[3px] border-ink bg-band px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Cara daftar</h2>
          <ol className="mt-5 space-y-5">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-4 text-lg leading-relaxed">
                <span
                  className="figures flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-extrabold text-white"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="min-w-0 pt-1.5 [overflow-wrap:anywhere]">
                  <span className="sr-only">Langkah {i + 1}: </span>
                  {step}
                </span>
              </li>
            ))}
          </ol>
          {stepsHelp && <p className="mt-6 text-lg leading-relaxed">{stepsHelp}</p>}
        </div>
      </section>

      <section className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Guru kamu: Cece Lina Chang</h2>
          <div className="mt-5 flex flex-wrap gap-4">
            <Image
              src="/images/uploads/settings/hero_image/migrated-0-1784362982350.webp"
              alt="Foto Cece Lina Chang"
              width={800}
              height={1200}
              sizes="128px"
              className="h-auto w-28 shrink-0 self-start rounded-[14px] border-[3px] border-ink sm:w-36"
            />
            <div className="min-w-[min(10rem,100%)] flex-1 text-lg leading-relaxed">
              <p>
                Cece mengajar masak dan baking dari dapurnya di {STORE.city}. Lebih dari {STUDENTS_TOTAL} murid sudah
                belajar lewat kelas online Cece.
              </p>
              <p className="mt-3">
                <Link href="/tentang" className="link">
                  Kenalan lebih dekat dengan Cece
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 pb-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>Pertanyaan yang sering masuk</h2>
          <dl className="mt-3 divide-y-2 divide-line">
            {faq.map((item) => (
              <div key={item.question} className="py-5">
                <dt className="text-xl font-extrabold leading-snug">{item.question}</dt>
                <dd className="mt-2 text-lg leading-relaxed">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section data-sticky-hide className="border-t-[3px] border-ink bg-band px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <h2 className={h2}>{course.title}</h2>
          <p className="mt-4">
            <span className="price-plate text-[1.75rem]">{course.price}</span>
          </p>
          <PayNowCta {...cta} label={payLabel} className="mt-4 w-full" />
          <p className="mt-2 text-lg">{priceNote}</p>
          <WhatsAppAsk {...cta} variant="link" label="Tanya Cece di WhatsApp" className="mt-1" />
        </div>
      </section>

      {others.length > 0 && (
        <section className="px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <h2 className={h2}>Kelas lain dari Cece</h2>
            <ul className="mt-5 space-y-4">
              {others.map((c) => (
                <ClassRow key={c.slug} course={c} />
              ))}
            </ul>
            <p className="mt-6">
              <Link href="/kursus" className="link text-lg">
                Lihat semua kelas
              </Link>
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
