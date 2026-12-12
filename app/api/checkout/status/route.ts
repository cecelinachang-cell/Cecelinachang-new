import { NextRequest, NextResponse } from 'next/server';
import { isOrderId } from '@/lib/ownCheckout';
import { readOwnOrder } from '@/lib/ownCheckoutServer';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';
import { grantAndWelcome, siteOrigin } from '@/lib/members/welcome';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/checkout/status?order=…: whether an order is paid, and how to pay
 * it while it is not. The order page polls this. The order id is the only
 * key (Lynk makes it, 32 random hex characters) and the answer never carries
 * the buyer's name, number or address.
 */
export async function GET(req: NextRequest) {
  if (isRateLimited(`checkout-status:${getClientIp(req)}`, 40, 60_000)) {
    return NextResponse.json({ ok: false, retry: true }, { status: 429, headers: NO_STORE });
  }
  const orderId = req.nextUrl.searchParams.get('order');
  if (!isOrderId(orderId)) return NextResponse.json({ ok: false, retry: false }, { status: 400, headers: NO_STORE });

  const result = await readOwnOrder(orderId);
  if (!result.ok) {
    const gone = result.code === 'ORDER_NOT_FOUND' || result.code === 'INVALID_ORDER_ID';
    return NextResponse.json({ ok: false, retry: !gone }, { status: gone ? 404 : 503, headers: NO_STORE });
  }
  // Paid: the class goes on the buyer's list now, while they are still on the page.
  if (result.order.status === 'PAID') await grantAndWelcome(orderId, siteOrigin(req));
  return NextResponse.json({ ok: true, order: result.order }, { headers: NO_STORE });
}
