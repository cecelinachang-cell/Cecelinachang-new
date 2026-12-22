import { describe, expect, it } from 'vitest';
import { buildOfferPopup, liveQaText, nextLiveQa } from './offer-popup';
import type { Course } from './courses';

const course = (slug: string, title: string, price: string, originalPrice?: string) =>
  ({ slug, title, price, originalPrice, students: 0, imageUrl: '/x.jpg' }) as unknown as Course;

const courses = [
  course('bakso-sapi-premium', 'Kelas Bakso Sapi Premium', 'Rp 599.000'),
  course('lapis-legit', 'Kelas Lapis Legit 3 Generasi', 'Rp 699.000', '799.000'),
];

describe('offer pop-up', () => {
  const before = new Date('2026-12-12T12:00:00+07:00');
  const afterFirst = new Date('2026-12-13T19:00:01+07:00');
  const afterAll = new Date('2027-01-18T00:00:01+07:00');

  it('counts down to the live Q&A on the Bakso page', () => {
    expect(nextLiveQa(before)?.endsAt).toBe('2026-12-13T19:00:00+07:00');
    const offer = buildOfferPopup(courses, before);
    expect(offer?.endsAt).toBe('2026-12-13T19:00:00+07:00');
    expect(offer?.whenText).toBe('Minggu, 13 Desember, jam 19.00 WIB');
    expect(offer?.tag).toBe('Penawaran terbatas');
    expect(offer?.main.price).toBe('Rp 599.000');
  });

  it('shows the Lapis struck price and the real saving', () => {
    const offer = buildOfferPopup(courses, before);
    expect(offer?.second).toMatchObject({ price: 'Rp 699.000', was: 'Rp 799.000', saving: 'Hemat Rp 100.000' });
  });

  it('leaves Lapis out when it has no struck price', () => {
    const plain = [courses[0], course('lapis-legit', 'Kelas Lapis Legit 3 Generasi', 'Rp 699.000')];
    expect(buildOfferPopup(plain, before)?.second).toBeUndefined();
  });

  it('moves on to the next live Q&A once the first has passed', () => {
    const offer = buildOfferPopup(courses, afterFirst);
    expect(offer?.endsAt).toBe('2026-12-26T19:00:00+07:00');
    expect(offer?.whenText).toBe('Sabtu, 26 Desember, jam 19.00 WIB');
    expect(offer?.id).not.toBe(buildOfferPopup(courses, before)?.id);
  });

  it('switches itself off once the last deadline has passed', () => {
    expect(buildOfferPopup(courses, afterAll)).toBeNull();
  });

  it('formats the date in Jakarta time', () => {
    expect(liveQaText('2026-12-27T12:00:00Z')).toBe('Minggu, 27 Desember, jam 19.00 WIB');
  });
});
