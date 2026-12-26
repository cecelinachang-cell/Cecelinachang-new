import { NextRequest, NextResponse } from 'next/server';
import { lynkBlockId } from '@/lib/lynk';
import { RESUME_COOKIE, isOrderId } from '@/lib/ownCheckout';

/**
 * Opens the order page on one order's payment screen, on any phone: the button
 * in a reminder. The order id travels in a short-lived cookie, not in the page
 * address, so it never reaches the ad pixel or the heatmap recordings.
 */
export function resumeOrder(req: NextRequest, slug: string, order: string | null, source: 'email' | 'whatsapp', step: 1 | 2): NextResponse {
  if (!lynkBlockId(slug)) return NextResponse.redirect(new URL('/', req.url), 303);
  const to = new URL(`/daftar/${slug}?utm_source=${source}&utm_medium=pengingat&utm_content=ke-${step}`, req.url);
  const res = NextResponse.redirect(to, 303);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  if (isOrderId(order)) {
    // Read (and cleared) by the page itself, so not httpOnly.
    res.cookies.set(RESUME_COOKIE, order, { maxAge: 600, path: `/daftar/${slug}`, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:' });
  }
  return res;
}
