import { NextRequest, NextResponse } from 'next/server';
import { keyMatches } from '@/lib/members/grant';
import { listStories, storyPhoto } from '@/lib/testimoni';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/testimoni/ekspor (Bearer MEMBERS_GRANT_KEY): every student story
 * for choosing what goes on the website and in ads, with no email addresses.
 * ?foto=<id> returns that story's photo. Each story says how it may be shown
 * (consent) under which wording (consent_version); a "privat" story has no name.
 */
export async function GET(req: NextRequest) {
  if (!keyMatches(req.headers.get('authorization'), process.env.MEMBERS_GRANT_KEY)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }
  try {
    const foto = req.nextUrl.searchParams.get('foto');
    if (foto) {
      const id = Number(foto);
      const photo = Number.isInteger(id) && id > 0 ? await storyPhoto(id) : null;
      if (!photo) return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
      return new NextResponse(new Uint8Array(photo.bytes), {
        headers: { 'Content-Type': photo.type, ...NO_STORE },
      });
    }
    return NextResponse.json({ ok: true, stories: await listStories() }, { headers: NO_STORE });
  } catch (err) {
    console.error('Story export failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 503, headers: NO_STORE });
  }
}
