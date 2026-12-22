import { NextResponse, after } from 'next/server';
import { nudgeUnpaid } from '@/lib/members/unpaid';
import { isCapiConfigured, sendToMeta } from '@/lib/metaCapi';
import { browserCopyEvent, newClickCookie } from '@/lib/metaEvent';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
// The answer goes out at once; the rest is for nudgeUnpaid after it.
export const maxDuration = 60;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/meta: passes the server copy of a pixel event on to Meta
 * (lib/serverCopy.ts sends it). `sent` tells whether Meta accepted it, so it
 * can be checked from the browser's network tab.
 */
export async function POST(req: Request) {
  // Generous: many phones share one address on Indonesian mobile networks.
  if (isRateLimited(`meta:${getClientIp(req)}`, 120, 60_000)) {
    return NextResponse.json({ sent: false }, { status: 429, headers: NO_STORE });
  }
  // Every page view passes here, so it also wakes the unpaid-order reminders, after the answer is sent.
  after(nudgeUnpaid);
  if (!isCapiConfigured()) return NextResponse.json({ sent: false }, { headers: NO_STORE });

  const raw = await req.text().catch(() => '');
  let event: ReturnType<typeof browserCopyEvent> = null;
  try {
    event = raw.length <= 8000 ? browserCopyEvent(req, JSON.parse(raw)) : null;
  } catch {
    // Not JSON: refused below.
  }
  if (!event) return NextResponse.json({ sent: false }, { status: 400, headers: NO_STORE });

  const res = NextResponse.json({ sent: await sendToMeta(event) }, { headers: NO_STORE });
  const fbc = newClickCookie(req, event);
  if (fbc) {
    const ours = new URL(event.event_source_url).hostname.endsWith('cecelinachang.com');
    res.cookies.set('_fbc', fbc, {
      maxAge: 90 * 24 * 60 * 60,
      path: '/',
      sameSite: 'lax',
      // Same scope as the one Meta's script sets, so there is never a second.
      ...(ours ? { domain: '.cecelinachang.com', secure: true } : {}),
    });
  }
  return res;
}
