import { NextRequest, NextResponse } from 'next/server';
import { getAllCourses } from '@/lib/courses';
import { ownedFromBuyerList, isBuyerListConfigured } from '@/lib/members/buyers';
import { ANNOUNCE_SETTING, DEFAULT_PER_DAY, announceCounts, sendAnnounce, sendAnnounceBatch } from '@/lib/members/announce';
import { keyMatches } from '@/lib/members/grant';
import { isEmailAddress, normalizeEmail } from '@/lib/members/token';
import { setSetting } from '@/lib/testimoni';

export const maxDuration = 120;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/belajar/umumkan (Bearer MEMBERS_GRANT_KEY): the switch for the
 * "your classes are on the website + free class for a story" email.
 *
 * { action: "status" }            counts only
 * { action: "test", email }       one email to that address (it must own a class)
 * { action: "start", limit? }     switch on and send the first batch now (max 90)
 * { action: "stop" }              switch off; the daily sweep sends nothing more
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'no database' }, { status: 503, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as {
    action?: unknown;
    email?: unknown;
    limit?: unknown;
  } | null;

  try {
    switch (body?.action) {
      case 'status':
        return NextResponse.json({ ok: true, ...(await announceCounts()) }, { headers: NO_STORE });
      case 'test': {
        const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
        if (!isEmailAddress(email)) return NextResponse.json({ ok: false, error: 'email needed' }, { status: 400, headers: NO_STORE });
        const slugs = await ownedFromBuyerList(email);
        if (!slugs.length) return NextResponse.json({ ok: false, error: 'that email owns no class' }, { status: 400, headers: NO_STORE });
        const result = await sendAnnounce(email, slugs, await getAllCourses());
        return NextResponse.json({ ok: result === 'sent', result }, { headers: NO_STORE });
      }
      case 'start': {
        await setSetting(ANNOUNCE_SETTING, 'on');
        const limit = typeof body.limit === 'number' ? Math.max(1, Math.min(90, Math.floor(body.limit))) : DEFAULT_PER_DAY;
        const batch = await sendAnnounceBatch(limit);
        return NextResponse.json({ ok: true, ...batch, ...(await announceCounts()) }, { headers: NO_STORE });
      }
      case 'stop':
        await setSetting(ANNOUNCE_SETTING, 'off');
        return NextResponse.json({ ok: true, ...(await announceCounts()) }, { headers: NO_STORE });
      default:
        return NextResponse.json({ ok: false, error: 'action: status, test, start or stop' }, { status: 400, headers: NO_STORE });
    }
  } catch (err) {
    console.error('Announce switch failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
