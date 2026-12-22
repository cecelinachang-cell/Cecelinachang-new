import { NextRequest, NextResponse } from 'next/server';
import { openToken } from '@/lib/members/token';
import { classPath, isClassSlug, redirectSignedIn } from '@/lib/members/signIn';

/**
 * GET /api/belajar/link?t=…: the button in the sign-in email. A valid link
 * signs the phone in for six months and opens "Kelas Saya", the class video
 * itself with ?kelas=<slug>, or the story form with ?ke=testimoni. An expired
 * or broken one goes back to the sign-in screen with a note.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.MEMBER_SESSION_SECRET;
  const kelas = req.nextUrl.searchParams.get('kelas');
  const email = await openToken(req.nextUrl.searchParams.get('t'), 'link', secret);
  if (!email || !secret) {
    return NextResponse.redirect(new URL(`/belajar?link=habis${isClassSlug(kelas) ? `&kelas=${kelas}` : ''}`, req.url), 303);
  }
  // ?ke=testimoni: the "story + free class" button in the announcement email.
  const path = req.nextUrl.searchParams.get('ke') === 'testimoni' ? '/belajar/testimoni' : isClassSlug(kelas) ? classPath(kelas) : '/belajar';
  return redirectSignedIn(req, path, email, secret);
}
