import type { LandingCopy, PlainCopy } from './landing-pages';

/**
 * "Praktik Bakso Bareng Cece": the Bakso class sold in dated practice batches
 * (offer: CLC-System/bakso-offer-batch-januari-2027.md; dates agreed by Cece,
 * 21 Dec 2026). Same class, same price, same guarantee. What the date limits
 * is the place in that batch's live session, never the class: so nothing here
 * may say the class closes, the price goes up, or "kesempatan terakhir".
 *
 * Each batch shows by itself from `showFrom` until `signUpEndsAt`; the next
 * one then takes over. With no batch open, the page is the ordinary Bakso
 * page again. Add the next batch to BAKSO_BATCHES before the last one ends.
 */
export interface CourseBatch {
  /** "Batch Januari": on the first screen and on the pay button. */
  name: string;
  /** ISO times with offset. */
  showFrom: string;
  signUpEndsAt: string;
  liveAt: string;
  /** The same dates as the buyer reads them (checked against the ISO times in the test). */
  signUpText: string;
  signUpShort: string;
  practiceText: string;
  liveText: string;
  /** Answer to "what if I sign up after this date?". */
  afterAnswer: string;
}

export const BATCH_SLUG = 'bakso-sapi-premium';
export const BATCH_TITLE = 'Praktik Bakso Bareng Cece';

export const BAKSO_BATCHES: CourseBatch[] = [
  {
    name: 'Batch Januari',
    // The page promises the 26 Dec live Q&A until it starts (landing-pages.ts, assurances).
    showFrom: '2026-12-26T19:00:00+07:00',
    signUpEndsAt: '2027-01-04T00:00:00+07:00',
    liveAt: '2027-01-09T19:00:00+07:00',
    signUpText: 'Minggu, 3 Januari',
    signUpShort: '3 Januari',
    practiceText: '4 sampai 8 Januari',
    liveText: 'Sabtu, 9 Januari',
    afterAnswer: 'Tetap bisa. Kamu masuk batch berikutnya, live-nya Sabtu, 23 Januari.',
  },
  {
    name: 'Batch Januari',
    showFrom: '2027-01-04T00:00:00+07:00',
    signUpEndsAt: '2027-01-18T00:00:00+07:00',
    liveAt: '2027-01-23T19:00:00+07:00',
    signUpText: 'Minggu, 17 Januari',
    signUpShort: '17 Januari',
    practiceText: '18 sampai 22 Januari',
    liveText: 'Sabtu, 23 Januari',
    // No batch 3 date yet, so it promises only what stays true without one.
    afterAnswer: 'Tetap bisa. Kelasnya langsung bisa ditonton, dan foto baksomu tetap dicek Cece lewat WhatsApp.',
  },
];

/** The batch open for sign-up now, or null (also for every other class). */
export function activeBatch(slug: string, now: Date = new Date()): CourseBatch | null {
  if (slug !== BATCH_SLUG) return null;
  const t = now.getTime();
  return BAKSO_BATCHES.find((b) => new Date(b.showFrom).getTime() <= t && t < new Date(b.signUpEndsAt).getTime()) ?? null;
}

/** Keeps "3 Januari" on one line. */
export const keepDate = (text: string) => text.replace(/(\d) (?=[A-Z])/g, '$1\u00A0');

export function batchPayLabel(batch: CourseBatch): string {
  return `Ikut ${batch.name}`;
}

/** The same button in the phone's sticky bar, where the full name doesn't fit next to the price. */
export const BATCH_BAR_LABEL = 'Ikut Batch';

/** "Cara ikutnya", in the order she lives it. */
export function batchSteps(batch: CourseBatch): { title: string; body: string }[] {
  return [
    { title: keepDate(`Daftar sampai ${batch.signUpText}.`), body: 'Kelasnya langsung bisa ditonton setelah bayar.' },
    {
      title: keepDate(`Praktik di rumah, ${batch.practiceText}.`),
      body: 'Pilih satu hari yang longgar. Dari mulai sampai bakso matang paling lama 3 jam.',
    },
    { title: 'Kirim foto baksomu ke WhatsApp Cece.', body: 'Dibalas paling lama 1x24 jam.' },
    { title: keepDate(`Ikut live ${batch.liveText}, jam 19.00 WIB.`), body: 'Cece bahas foto murid dan jawab pertanyaanmu.' },
  ];
}

/**
 * The Bakso page's copy during a batch. Student messages, guarantee and the
 * existing answers stay as they are. The video length is left out: the page
 * said 40 minutes, but the video buyers get since 12 Dec 2026 is 32.
 */
export function withBatch<T extends LandingCopy & { plain: PlainCopy }>(copy: T, batch: CourseBatch | null): T {
  if (!batch) return copy;
  const questions = [
    {
      question: `Kalau ${batch.liveText} tidak bisa ikut live?`,
      answer: 'Kirim pertanyaan dan fotomu lewat WhatsApp. Cece tetap jawab, dan videonya tetap bisa ditonton kapan saja.',
    },
    { question: `Kalau daftar setelah ${batch.signUpShort}?`, answer: batch.afterAnswer },
    {
      question: 'Belum sempat praktik sebelum live?',
      answer: 'Tidak apa-apa. Tetap ikut live dan dengarkan dulu. Garansinya tetap 30 hari sejak kamu beli.',
    },
  ];
  const pay = `"${batchPayLabel(batch)}"`;
  return {
    ...copy,
    plain: {
      ...copy.plain,
      what: 'Tonton kelasnya, praktik di rumah, kirim foto baksomu. Hari Sabtu, Cece bahas hasilnya bareng-bareng.',
      priceNote: keepDate(`Sekali bayar. Daftar sampai ${batch.signUpText} untuk ikut live ${batch.liveText}.`),
      steps: copy.plain.steps.map((s) => s.replace('"Bayar Sekarang"', pay)),
      faqQuestions: [...questions.map((q) => q.question), ...copy.plain.faqQuestions],
    },
    offerIncludes: [
      '3 resep dalam 1 kelas: bakso sapi, bakso urat, dan bakso tahu',
      'Video yang bisa diulang-ulang, akses seumur hidup',
      'E-book resep dan kartu resep huruf besar, tinggal cetak dan tempel di dapur',
      'Klinik Bakso: kirim foto baksomu, Cece kasih tahu salahnya di mana',
      `Live bareng Cece dan teman satu batch, ${batch.liveText}`,
      'Dibantu sampai kelasnya bisa dibuka',
      'Sertifikat digital',
    ],
    faq: [...questions, ...copy.faq],
  };
}
