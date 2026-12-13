import { NextResponse, type NextRequest } from 'next/server';
import { getOwnedSlugs } from '@/lib/members/access';
import { getMemberEmail } from '@/lib/members/session';
import { isClassSlug } from '@/lib/members/signIn';

export const dynamic = 'force-dynamic';

/**
 * GET /api/belajar/punya?kelas=<slug>: does the buyer signed in on this phone
 * already own this class? The order page asks, so a buyer who comes back to
 * "find" her video gets a Tonton button instead of the form, and never pays
 * twice by mistake. Says only yes or no, and only about this browser's buyer.
 */
export async function GET(req: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' };
  const kelas = req.nextUrl.searchParams.get('kelas');
  const email = await getMemberEmail();
  if (!email || !isClassSlug(kelas)) return NextResponse.json({ owns: false }, { headers });
  const access = await getOwnedSlugs(email);
  return NextResponse.json({ owns: access.state === 'ok' && access.slugs.includes(kelas) }, { headers });
}
