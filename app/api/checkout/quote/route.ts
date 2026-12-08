import { NextRequest, NextResponse } from 'next/server';
import { checkoutErrorText, parseQuoteBody } from '@/lib/ownCheckout';
import { quoteOwnOrder } from '@/lib/ownCheckoutServer';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/checkout/quote: the price of a basket on the order page (the
 * class, the extras ticked, a voucher code) and each payment method's fee on
 * it. Nothing is ordered and nothing is stored. A voucher is checked with
 * Lynk, so an unknown code answers `code: VOUCHER_INVALID` with its words.
 */
export async function POST(req: NextRequest) {
  // Every tick and every voucher try asks once; Lynk allows 30 checks a minute for the store.
  if (isRateLimited(`checkout-quote:${getClientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, code: 'RATE_LIMITED', error: checkoutErrorText('RATE_LIMITED') }, { status: 429, headers: NO_STORE });
  }
  const input = parseQuoteBody(await req.json().catch(() => null));
  if (!input) {
    return NextResponse.json({ ok: false, code: 'INVALID_REQUEST', error: checkoutErrorText('VOUCHER_INVALID') }, { status: 400, headers: NO_STORE });
  }

  const result = await quoteOwnOrder(input);
  if (!result.ok) {
    const status = result.code === 'VOUCHER_INVALID' || result.code.startsWith('ADDON_') ? 422 : result.code === 'UNKNOWN_CLASS' ? 404 : 502;
    return NextResponse.json(
      { ok: false, code: result.code, error: checkoutErrorText(result.code), fallbackUrl: result.fallbackUrl },
      { status, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ok: true, quote: result.quote }, { headers: NO_STORE });
}
