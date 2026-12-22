import { NextRequest, NextResponse } from 'next/server';
import { isBuyerListConfigured } from '@/lib/members/buyers';
import { keyMatches } from '@/lib/members/grant';
import { runUnpaidReminders, startUnpaid, stopUnpaid, unpaidCounts } from '@/lib/members/unpaid';

export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/belajar/pengingat (Bearer MEMBERS_GRANT_KEY): the switch for the
 * unpaid-order reminders. Answers counts only.
 *
 * { action: "status" }  sent so far, and how many of those then bought
 * { action: "start" }   on, for orders made from now
 * { action: "run" }     send what is due now
 * { action: "stop" }    off at once
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'no database' }, { status: 503, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  try {
    let run: Awaited<ReturnType<typeof runUnpaidReminders>> | undefined;
    if (body?.action === 'start') await startUnpaid();
    else if (body?.action === 'stop') await stopUnpaid();
    else if (body?.action === 'run') run = await runUnpaidReminders();
    else if (body?.action !== 'status') {
      return NextResponse.json({ ok: false, error: 'action: status, start, run or stop' }, { status: 400, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, ...(run ? { run } : {}), ...(await unpaidCounts()) }, { headers: NO_STORE });
  } catch (err) {
    console.error('Reminder switch failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
