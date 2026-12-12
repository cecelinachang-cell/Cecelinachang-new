import { NextRequest, NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/links';
import { isBuyerListConfigured, sweepOpenOrders } from '@/lib/members/buyers';
import { sendReadyEmail } from '@/lib/members/welcome';

export const maxDuration = 60;

/**
 * Once a day (see vercel.json): asks Lynk about every order made on our order
 * page in the last 3 days that is not paid yet. Catches the buyer who paid
 * and closed the page before it saw the payment: their class goes on the
 * buyer list and the "kelas siap" email goes out. Signing in on /belajar
 * runs the same check for that buyer at once, so nobody has to wait for this.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  // Without a secret set, "Bearer undefined" must not pass.
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: true, skipped: 'no database' });

  try {
    const { checked, grants, closed } = await sweepOpenOrders();
    let emailed = 0;
    for (const grant of grants) if ((await sendReadyEmail(grant, SITE_URL)) === 'sent') emailed += 1;
    return NextResponse.json({ ok: true, checked, granted: grants.length, emailed, closed });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('own-orders sweep failed:', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
