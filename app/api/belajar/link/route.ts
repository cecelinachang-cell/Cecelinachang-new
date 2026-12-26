import { NextRequest, NextResponse } from 'next/server';
import { IMLEK_CLASS, IMLEK_TAGS, IMLEK_TARGET } from '@/lib/members/imlekLink';
import { memberOrderPath } from '@/lib/members/offer';
import { openToken } from '@/lib/members/token';
import { classPath, isClassSlug, redirectSignedIn } from '@/lib/members/signIn';

/**
 * GET /api/belajar/link?t=…: the button in the sign-in email. A valid link
 * signs the phone in for six months and opens "Kelas Saya", the class video
 * itself with ?kelas=<slug>, the story form with ?ke=testimoni, or the Lapis
 * Legit order page at the member price with ?ke=lapis (the Imlek email). An
 * expired or broken one goes back to the sign-in screen with a note.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.MEMBER_SESSION_SECRET;
  const ke = req.nextUrl.searchParams.get('ke');
  // Kelas Saya puts this class first among the ones to buy, so an expired offer link still leads to it.
  const kelas = ke === IMLEK_TARGET ? IMLEK_CLASS : req.nextUrl.searchParams.get('kelas');
  const email = await openToken(req.nextUrl.searchParams.get('t'), 'link', secret);
  if (!email || !secret) {
    return NextResponse.redirect(new URL(`/belajar?link=habis${isClassSlug(kelas) ? `&kelas=${kelas}` : ''}`, req.url), 303);
  }
  if (ke === IMLEK_TARGET) return redirectSignedIn(req, await memberOrderPath(IMLEK_CLASS, IMLEK_TAGS), email, secret);
  // ?ke=testimoni: the "story + free class" button in the announcement email.
  const path = ke === 'testimoni' ? '/belajar/testimoni' : isClassSlug(kelas) ? classPath(kelas) : '/belajar';
  return redirectSignedIn(req, path, email, secret);
}
