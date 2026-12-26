import { NextRequest, NextResponse } from 'next/server';
import { isBuyerListConfigured } from '@/lib/members/buyers';
import { keyMatches } from '@/lib/members/grant';
import { IMLEK_SETTING, imlekCounts, previewImlek, sendImlekBatch } from '@/lib/members/imlek';
import { setSetting } from '@/lib/testimoni';

export const maxDuration = 120;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/belajar/imlek (Bearer MEMBERS_GRANT_KEY): the switch for the
 * one-time Imlek email about the Lapis Legit class (lib/members/imlek.ts).
 *
 * { action: "status" }    counts only
 * { action: "preview" }   the email as it would look now, for a made-up buyer; sends nothing
 * { action: "start" }     switch on; batches go with the daily sweep, 5-31 January 2027
 * { action: "run" }       one batch now, under the same conditions as the sweep
 * { action: "stop" }      switch off; nothing more goes out
 */
export async function POST(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  if (!isBuyerListConfigured()) return NextResponse.json({ ok: false, error: 'no database' }, { status: 503, headers: NO_STORE });
  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;

  try {
    switch (body?.action) {
      case 'status':
        break;
      case 'preview': {
        const preview = await previewImlek();
        return NextResponse.json(preview, { status: preview.ok ? 200 : 503, headers: NO_STORE });
      }
      case 'run': {
        const run = await sendImlekBatch();
        return NextResponse.json({ ok: true, run, ...(await imlekCounts()) }, { headers: NO_STORE });
      }
      case 'start':
      case 'stop':
        await setSetting(IMLEK_SETTING, body.action === 'start' ? 'on' : 'off');
        break;
      default:
        return NextResponse.json({ ok: false, error: 'action: status, preview, start, run or stop' }, { status: 400, headers: NO_STORE });
    }
    return NextResponse.json({ ok: true, ...(await imlekCounts()) }, { headers: NO_STORE });
  } catch (err) {
    console.error('Imlek switch failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
