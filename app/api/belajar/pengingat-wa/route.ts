import { NextRequest, NextResponse } from 'next/server';
import { isBuyerListConfigured } from '@/lib/members/buyers';
import { keyMatches } from '@/lib/members/grant';
import { releaseWaReminder, startWa, stopWa, takeWaReminders, waCounts } from '@/lib/members/unpaidWa';

export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store' };
const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

/**
 * POST /api/belajar/pengingat-wa (Bearer WA_REMINDER_KEY): used only by the
 * WhatsApp assistant. Its own key, so that computer can't give classes away.
 *
 * { action: "due" }                 orders to message now; each is claimed
 * { action: "failed", orderId }     it did not go out, the second email may
 * { action: "later", orderId }      the buyer is chatting now, offer it again
 * { action: "status" | "start" | "stop" }   the switch
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.WA_REMINDER_KEY)) return answer({ ok: false }, 401);
  if (!isBuyerListConfigured()) return answer({ ok: false, error: 'no database' }, 503);
  const body = (await req.json().catch(() => null)) as { action?: unknown; orderId?: unknown } | null;
  try {
    switch (body?.action) {
      case 'due':
        return answer({ ok: true, ...(await takeWaReminders()) });
      case 'failed':
      case 'later':
        return answer({ ok: await releaseWaReminder(body.orderId, body.action) });
      case 'start':
        await startWa();
        break;
      case 'stop':
        await stopWa();
        break;
      case 'status':
        break;
      default:
        return answer({ ok: false, error: 'action: due, failed, later, status, start or stop' }, 400);
    }
    return answer({ ok: true, ...(await waCounts()) });
  } catch (err) {
    console.error('WhatsApp reminders failed:', err instanceof Error ? err.message : err);
    return answer({ ok: false }, 503);
  }
}
