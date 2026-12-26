import { NextRequest, NextResponse } from 'next/server';
import { checkoutErrorText, parseOwnCheckoutBody } from '@/lib/ownCheckout';
import { watchOnSiteHref } from '@/lib/members/ready';
import { createOwnOrder } from '@/lib/ownCheckoutServer';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { sealOrderPass } from '@/lib/members/token';
import { isBuyerListConfigured, recordOrder } from '@/lib/members/buyers';
import { grantAndWelcome, siteOrigin } from '@/lib/members/welcome';
import { clickDataFrom } from '@/lib/metaCapi';

const NO_STORE = { 'Cache-Control': 'no-store' };

// Lynk may hold a checkout for up to ~50 seconds before answering.
export const maxDuration = 60;

/**
 * POST /api/checkout: turns the order page's form (name, WhatsApp number,
 * email address, payment method) into a Lynk order and answers with how to
 * pay it. The price is never read from the request: Lynk sets it.
 *
 * The order, with the buyer's details, lives in the Lynk account. Our side
 * keeps the order id, email and class (lib/members/buyers.ts), so the
 * payment can open the class on the website, plus what Meta needs to credit
 * the sale to its ad (ad click cookies, IP, browser, hashed phone), and for
 * 3 days the WhatsApp number, for one reminder if the order stays unpaid.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  // 8/min: enough for a household behind one mobile IP, far under Lynk's
  // 30 orders a minute for the whole store.
  if (isRateLimited(`checkout:${ip}`, 8, 60_000)) {
    return NextResponse.json({ ok: false, error: checkoutErrorText('RATE_LIMITED') }, { status: 429, headers: NO_STORE });
  }

  const body = await req.json().catch(() => null);

  // Honeypot: bots fill hidden fields, humans never see them.
  if (body && typeof body === 'object' && (body as Record<string, unknown>).website) {
    return NextResponse.json({ ok: false, error: checkoutErrorText('') }, { status: 400, headers: NO_STORE });
  }

  // A class that plays on the website takes any email; one still sent through Google Drive needs a Gmail.
  const slug = body && typeof body === 'object' ? String((body as Record<string, unknown>).courseSlug ?? '').trim() : '';
  const input = parseOwnCheckoutBody(body, { anyEmail: Boolean(slug && watchOnSiteHref(slug)) });
  if ('error' in input) {
    return NextResponse.json({ ok: false, error: input.error, field: input.field }, { status: 400, headers: NO_STORE });
  }

  const result = await createOwnOrder(input, ip);
  if (!result.ok) {
    const status = result.code === 'RATE_LIMITED' ? 429 : result.code === 'UNKNOWN_CLASS' ? 404 : 502;
    return NextResponse.json(
      { ok: false, error: checkoutErrorText(result.code), fallbackUrl: result.fallbackUrl },
      { status, headers: NO_STORE },
    );
  }
  // Kelas Saya: remember which email and class this order is for, so the
  // payment becomes access on our own buyer list. A database hiccup must not
  // cost the buyer their order: the pass below still signs them in, and Cece
  // can add them by hand.
  if (isBuyerListConfigured()) {
    try {
      // What Meta needs to credit the sale to the ad it came from (lib/metaCapi.ts).
      const click = clickDataFrom(req, input.phone, req.headers.get('referer'));
      await recordOrder(result.order.orderId, input.email, input.courseSlug, { value: result.goods, click, addonSlugs: result.addonSlugs, phone: input.phone });
      if (result.order.status === 'PAID') await grantAndWelcome(result.order.orderId, siteOrigin(req));
    } catch (err) {
      console.error('Buyer list: could not record an order:', err instanceof Error ? err.message : err);
    }
  }
  // Kelas Saya: a sealed note tying this order to the email on the form, kept
  // only in this browser, so the paid screen can sign the buyer in.
  const secret = process.env.MEMBER_SESSION_SECRET;
  const pass = secret ? await sealOrderPass(input.email, result.order.orderId, secret) : undefined;
  return NextResponse.json({ ok: true, order: result.order, pass }, { headers: NO_STORE });
}
