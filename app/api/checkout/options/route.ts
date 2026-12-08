import { NextRequest, NextResponse } from 'next/server';
import { loadCheckoutOptions } from '@/lib/ownCheckoutServer';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/checkout/options?slug=…: the price Lynk will bill for a class and
 * the ways to pay it, each with its fee. Feeds the order page (/daftar/[slug]).
 * `ok: false` carries `fallbackUrl`, the class's own Lynk checkout page.
 */
export async function GET(req: NextRequest) {
  if (isRateLimited(`checkout-options:${getClientIp(req)}`, 60, 60_000)) {
    return NextResponse.json({ ok: false, reason: 'busy', fallbackUrl: null }, { status: 429, headers: NO_STORE });
  }
  const slug = (req.nextUrl.searchParams.get('slug') || '').slice(0, 200);
  if (!slug) return NextResponse.json({ ok: false, reason: 'unknown_class', fallbackUrl: null }, { status: 400, headers: NO_STORE });

  const options = await loadCheckoutOptions(slug);
  const status = options.ok ? 200 : options.reason === 'unknown_class' ? 404 : 503;
  return NextResponse.json(options, { status, headers: NO_STORE });
}
