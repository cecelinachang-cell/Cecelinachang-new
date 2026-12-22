import { NextRequest, NextResponse } from 'next/server';
import { isBuyerListConfigured } from '@/lib/members/buyers';
import { keyMatches } from '@/lib/members/grant';
import { VOUCHER_SETTING, memberVoucher, voucherReport } from '@/lib/members/offer';
import { isVoucherCode, normalizeVoucher } from '@/lib/ownCheckout';
import { setSetting } from '@/lib/testimoni';

export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/belajar/harga-murid (Bearer MEMBERS_GRANT_KEY): the switch for the
 * member price in Kelas Saya (lib/members/offer.ts).
 *
 * { action: "status" }          the voucher in use and what Lynk makes of it, class by class
 * { action: "set", voucher }    use this Lynk voucher from now on
 * { action: "off" }             no member price; everyone sees the normal prices
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'no database' }, { status: 503, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as { action?: unknown; voucher?: unknown } | null;

  try {
    switch (body?.action) {
      case 'status':
        break;
      case 'set': {
        const voucher = typeof body.voucher === 'string' ? normalizeVoucher(body.voucher) : '';
        if (!isVoucherCode(voucher)) return NextResponse.json({ ok: false, error: 'voucher needed' }, { status: 400, headers: NO_STORE });
        await setSetting(VOUCHER_SETTING, voucher);
        break;
      }
      case 'off':
        await setSetting(VOUCHER_SETTING, '');
        break;
      default:
        return NextResponse.json({ ok: false, error: 'action: status, set or off' }, { status: 400, headers: NO_STORE });
    }
    const voucher = await memberVoucher();
    return NextResponse.json({ ok: true, voucher, classes: voucher ? await voucherReport(voucher) : [] }, { headers: NO_STORE });
  } catch (err) {
    console.error('Member price switch failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
