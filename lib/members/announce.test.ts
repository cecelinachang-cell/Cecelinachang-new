import { describe, expect, it } from 'vitest';
import { courses } from '@/app/data/courses';
import { memberOfferFor } from '@/lib/members/announce';
import { otherClasses, ownedClasses } from '@/lib/members/classes';
import { giftFor } from '@/lib/testimoni';

const all = Object.fromEntries(courses.map((c) => [c.slug, { normal: 499000, price: 449100 }]));

describe('memberOfferFor', () => {
  it('names a class Kelas Saya shows, never one they own or can get free', () => {
    for (const { slug } of courses) {
      const offer = memberOfferFor([slug], courses, all);
      expect(offer).toMatchObject({ percent: 10 });
      const shown = otherClasses(courses, [slug], ownedClasses(courses, [slug])[0].slug).slice(0, 3);
      const named = shown.find((c) => offer!.title.endsWith(c.title.replace(/^kelas\s+/i, '')));
      expect(named).toBeDefined();
      expect(named!.slug).not.toBe(giftFor([slug]));
    }
  });

  it('says nothing without a real lower price, or when they own everything', () => {
    expect(memberOfferFor(['bakso-sapi-premium'], courses, {})).toBeNull();
    const same = Object.fromEntries(courses.map((c) => [c.slug, { normal: 499000, price: 499000 }]));
    expect(memberOfferFor(['bakso-sapi-premium'], courses, same)).toBeNull();
    expect(memberOfferFor(courses.map((c) => c.slug), courses, all)).toBeNull();
  });
});
