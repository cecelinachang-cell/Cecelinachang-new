import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLandingCopy, hasPlainPage } from '@/app/data/landing-pages';
import { OwnCheckout } from '@/components/checkout/OwnCheckout';
import { getCourseBySlug } from '@/lib/courses';
import { lynkBlockId, lynkCheckoutUrl } from '@/lib/lynk';
import { watchOnSiteHref } from '@/lib/members/ready';
import { activeBatch, withBatch } from '@/app/data/bakso-batch';
import { buildOfferPopup } from '@/lib/offer-popup';

export const revalidate = 60;

/**
 * Our own order page: three fields in Indonesian, then the payment code,
 * all on cecelinachang.com. Lynk only produces the payment (lib/lynkApi.ts).
 * Reached from "Bayar Sekarang" for the classes in
 * NEXT_PUBLIC_OWN_CHECKOUT_SLUGS (lib/ownCheckout.ts).
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = lynkBlockId(slug) ? await getCourseBySlug(slug) : null;
  return {
    title: course ? `Daftar ${course.title}` : 'Kelas Tidak Ditemukan',
    // A step in a purchase, not a page to land on from Google.
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
    alternates: { canonical: `/daftar/${slug}` },
  };
}

export default async function OrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = lynkBlockId(slug) ? await getCourseBySlug(slug) : null;
  if (!course) notFound();

  const copy = getLandingCopy(slug);
  const guarantee = copy && 'guarantee' in copy ? copy.guarantee : undefined;

  return (
    <OwnCheckout
      courseSlug={course.slug}
      courseTitle={course.title}
      price={course.price}
      priceNote={hasPlainPage(copy) ? withBatch(copy, activeBatch(slug)).plain.priceNote : undefined}
      guaranteeLine={guarantee?.short}
      backHref={copy ? `/lp/${course.slug}` : `/kursus/${course.slug}`}
      lynkUrl={lynkCheckoutUrl(course.slug, 'landing_page')}
      watchHref={watchOnSiteHref(course.slug)}
      // Only the Bakso order page has an offer (lib/offer-popup.ts returns null for others).
      offer={buildOfferPopup([course])}
    />
  );
}
