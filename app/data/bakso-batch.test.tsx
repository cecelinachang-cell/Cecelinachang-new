import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Course } from '@/lib/courses';
import { buildOfferPopup, liveQaText } from '@/lib/offer-popup';
import { ClassPage } from '@/components/kelas/ClassPage';
import { PlainLandingBody } from '@/components/landing/PlainLandingBody';
import { activeAssurances, getLandingCopy, hasPlainPage } from './landing-pages';
import { activeBatch, BAKSO_BATCHES } from './bakso-batch';

// It loads its messages on its own (async), which this renderer can't wait for.
vi.mock('@/components/kelas/StudentMessages', () => ({ StudentMessages: () => null }));

const SLUG = 'bakso-sapi-premium';
const copy = getLandingCopy(SLUG);
if (!hasPlainPage(copy)) throw new Error('no plain copy');

const course = {
  slug: SLUG,
  title: 'Kelas Bakso Sapi Premium',
  description: 'x',
  price: 'Rp 599.000',
  duration: '40 menit',
  students: 469,
  imageUrl: '/x.jpg',
  benefits: ['Teknik menggiling dan menguleni daging sapi'],
} as unknown as Course;

const BEFORE = '2026-12-26T18:59:00+07:00';
const BATCH_1 = '2026-12-27T09:00:00+07:00';
const BATCH_2 = '2027-01-04T00:00:00+07:00';
const AFTER = '2027-01-18T00:00:00+07:00';

async function pages(): Promise<[string, string][]> {
  // Dates are held together with no-break spaces; compare them as plain text.
  const plain = (html: string) => html.replace(/\u00A0/g, ' ');
  return [
    ['baru', plain(renderToStaticMarkup(await ClassPage({ course, others: [] })))],
    ['lama', plain(renderToStaticMarkup(<PlainLandingBody course={course} copy={copy as never} hook="Hook iklan" />))],
  ];
}

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

describe('batch dates', () => {
  it('spells every date the way its ISO time reads in Jakarta', () => {
    for (const b of BAKSO_BATCHES) {
      expect(liveQaText(b.liveAt)).toBe(`${b.liveText}, jam 19.00 WIB`);
      const lastDay = new Date(new Date(b.signUpEndsAt).getTime() - 1000).toISOString();
      expect(liveQaText(lastDay).startsWith(`${b.signUpText}, jam 23.59`)).toBe(true);
      expect(b.signUpText.endsWith(b.signUpShort)).toBe(true);
      expect(new Date(b.signUpEndsAt).getTime()).toBeLessThan(new Date(b.liveAt).getTime());
    }
  });

  it('opens when the 26 Dec live starts, hands over to batch 2, then ends', () => {
    expect(activeBatch(SLUG, new Date(BEFORE))).toBeNull();
    expect(activeBatch(SLUG, new Date('2026-12-26T19:00:00+07:00'))).toBe(BAKSO_BATCHES[0]);
    expect(activeBatch(SLUG, new Date('2027-01-03T23:59:59+07:00'))).toBe(BAKSO_BATCHES[0]);
    expect(activeBatch(SLUG, new Date(BATCH_2))).toBe(BAKSO_BATCHES[1]);
    expect(activeBatch(SLUG, new Date(AFTER))).toBeNull();
    expect(activeBatch('otak-otak', new Date(BATCH_1))).toBeNull();
  });

  it('never shows a batch next to the old live Q&A line', () => {
    const shown = activeAssurances(copy.assurances, new Date(BATCH_1));
    expect(shown.some((a) => a.icon === 'calendar')).toBe(false);
  });
});

describe('both Bakso pages', () => {
  it('stay the ordinary page before and after the batches', async () => {
    for (const now of [BEFORE, AFTER]) {
      vi.setSystemTime(new Date(now));
      for (const [, html] of await pages()) {
        expect(html).not.toContain('Batch Januari');
        expect(html).toContain('Bayar Sekarang');
      }
    }
  });

  it('carry the same batch 1 offer', async () => {
    vi.setSystemTime(new Date(BATCH_1));
    for (const [, html] of await pages()) {
      expect(html).toContain('Praktik Bakso Bareng Cece');
      expect(html).toContain('Rp 599.000');
      expect(html).toContain('Daftar sampai Minggu, 3 Januari untuk ikut live Sabtu, 9 Januari.');
      expect(html).toContain('Praktik di rumah, 4 sampai 8 Januari.');
      expect(html).toContain('Kalau daftar setelah 3 Januari?');
      expect(html).toContain('Garansi Bakso Kenyal');
      expect(html).toContain('Kelas Bakso Sapi Premium');
      // The button and the sign-up steps name the same words.
      expect(html).toContain('Ikut Batch Januari');
      expect(html).not.toContain('Bayar Sekarang');
      // The video is 32 minutes, not 40; and nothing pretends the class ends.
      expect(html).not.toContain('40 menit');
      expect(html).not.toMatch(/ditutup|terakhir|terbatas/i);
    }
  });

  it('move to batch 2 with none of the batch 1 dates left as an offer', async () => {
    vi.setSystemTime(new Date(BATCH_2));
    for (const [, html] of await pages()) {
      expect(html).toContain('Daftar sampai Minggu, 17 Januari untuk ikut live Sabtu, 23 Januari.');
      expect(html).toContain('18 sampai 22 Januari');
      expect(html).not.toMatch(/\b(3|9) Januari/);
    }
  });
});

describe('offer sheet during a batch', () => {
  it('counts down to the end of sign-up and names the live', () => {
    const offer = buildOfferPopup([course], new Date(BATCH_1));
    expect(offer).toMatchObject({
      id: 'batch-2027-01-04',
      endsAt: '2027-01-04T00:00:00+07:00',
      whenText: 'Sabtu, 9 Januari, jam 19.00 WIB',
      tag: 'Daftar sampai 3 Januari',
    });
    expect(offer?.line.replace(/\u00A0/g, ' ')).toBe(
      'Daftar sampai Minggu, 3 Januari untuk ikut live Sabtu, 9 Januari, jam 19.00 WIB.',
    );
    expect(JSON.stringify(offer)).not.toMatch(/terbatas|Berakhir/);
    expect(buildOfferPopup([course], new Date(BATCH_2))?.whenText).toContain('23 Januari');
  });
});
