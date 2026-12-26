import { NextRequest, NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/links';
import { isBuyerListConfigured, sweepOpenOrders } from '@/lib/members/buyers';
import { sendReadyEmail } from '@/lib/members/welcome';
import { sendAnnounceBatch } from '@/lib/members/announce';
import { sendImlekBatch } from '@/lib/members/imlek';
import { runUnpaidReminders } from '@/lib/members/unpaid';

export const maxDuration = 120;

/**
 * Once a day (see vercel.json): asks Lynk about every order made on our order
 * page in the last 3 days that is not paid yet. Catches the buyer who paid
 * and closed the page before it saw the payment: their class goes on the
 * buyer list and the "kelas siap" email goes out. Signing in on /belajar
 * runs the same check for that buyer at once, so nobody has to wait for this.
 */
export async function GET(req: NextRequest) {
  const started = Date.now();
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
    // Before the announcement: these few matter more if the day's email limit is near.
    const reminders = await runUnpaidReminders().catch((err) => {
      console.error('Unpaid reminders failed:', err instanceof Error ? err.message : err);
      return null;
    });
    // The "classes on the website + free class for a story" email, a day's batch while switched on.
    const announce = await sendAnnounceBatch().catch((err) => {
      console.error('Announcement batch failed:', err instanceof Error ? err.message : err);
      return null;
    });
    // The one-time Imlek offer, only once the announcement has nobody left; ends before this route's 120 s.
    const imlek = await sendImlekBatch({ stopAt: started + 100_000 }).catch((err) => {
      console.error('Imlek batch failed:', err instanceof Error ? err.message : err);
      return null;
    });
    return NextResponse.json({ ok: true, checked, granted: grants.length, emailed, closed, reminders, announce, imlek });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('own-orders sweep failed:', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
