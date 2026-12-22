import { NextRequest, NextResponse } from 'next/server';
import { openToken } from '@/lib/members/token';
import { redirectSignedIn } from '@/lib/members/signIn';

/**
 * GET /api/belajar/link?t=…: the button in the sign-in email. A valid link
 * signs the phone in for six months and opens "Kelas Saya" (or the story
 * form, with ?ke=testimoni); an expired or
 * broken one goes back to the sign-in screen with a note.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.MEMBER_SESSION_SECRET;
  const email = await openToken(req.nextUrl.searchParams.get('t'), 'link', secret);
  if (!email || !secret) {
    return NextResponse.redirect(new URL('/belajar?link=habis', req.url), 303);
  }
  // ?ke=testimoni: the "story + free class" button in the announcement email.
  const path = req.nextUrl.searchParams.get('ke') === 'testimoni' ? '/belajar/testimoni' : '/belajar';
  return redirectSignedIn(req, path, email, secret);
}
