import { NextRequest, NextResponse } from 'next/server';
import { checkoutErrorText, parseOwnCheckoutBody } from '@/lib/ownCheckout';
import { createOwnOrder } from '@/lib/ownCheckoutServer';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { sealOrderPass } from '@/lib/members/token';

const NO_STORE = { 'Cache-Control': 'no-store' };

// Lynk may hold a checkout for up to ~50 seconds before answering.
export const maxDuration = 60;

/**
 * POST /api/checkout: turns the order page's form (name, WhatsApp number,
 * Gmail address, payment method) into a Lynk order and answers with how to
 * pay it. The price is never read from the request: Lynk sets it.
 *
 * Nothing is stored on our side. The order, with the buyer's details, lives
 * in the Lynk account, exactly as it does for orders made on Lynk's own page.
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

  const input = parseOwnCheckoutBody(body);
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
  // Kelas Saya: a sealed note tying this order to the Gmail on the form, kept
  // only in this browser, so the paid screen can sign the buyer in.
  const secret = process.env.MEMBER_SESSION_SECRET;
  const pass = secret ? await sealOrderPass(input.gmail, result.order.orderId, secret) : undefined;
  return NextResponse.json({ ok: true, order: result.order, pass }, { headers: NO_STORE });
}
