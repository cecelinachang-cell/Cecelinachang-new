import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Course } from '@/lib/courses';

// Live setup since 12 Dec 2026: Bakso is sold on our own order page and plays
// on the website, so the order page takes any email, not only Gmail.
vi.mock('@/lib/ownCheckout', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/ownCheckout')>()),
  usesOwnCheckout: (slug: string) => slug === 'bakso-sapi-premium',
}));
vi.mock('@/lib/members/ready', () => ({
  watchOnSiteHref: (slug: string) => (slug === 'bakso-sapi-premium' ? `/belajar/${slug}` : undefined),
}));

const { getLandingCopy, hasPlainPage } = await import('@/app/data/landing-pages');
const { ownCheckoutSteps } = await import('@/lib/ownCheckout');
const { PlainLandingBody } = await import('./PlainLandingBody');

const copy = getLandingCopy('bakso-sapi-premium');
if (!hasPlainPage(copy)) throw new Error('bakso-sapi-premium has no plain copy');

const course = {
  slug: 'bakso-sapi-premium',
  title: 'Kelas Bakso Sapi Premium',
  price: 'Rp 599.000',
  students: 469,
  imageUrl: '/x.jpg',
  benefits: [],
} as unknown as Course;

const html = renderToStaticMarkup(<PlainLandingBody course={course} copy={copy} hook="Bakso kenyal" />);
const join = html.slice(html.indexOf('Cara daftar'), html.indexOf('Kata murid yang sudah praktek'));

describe('PlainLandingBody "Cara daftar" on the live order page', () => {
  it('shows the same steps as the class page, asking for any email', () => {
    for (const step of ownCheckoutSteps(copy.plain.steps, true)) {
      expect(join).toContain(step.replace(/"/g, '&quot;'));
    }
    expect(join).toContain('alamat email kamu');
  });

  it('no longer asks for a Gmail address', () => {
    expect(join).not.toContain('Gmail');
  });
});
