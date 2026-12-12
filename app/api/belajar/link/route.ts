import { NextRequest, NextResponse } from 'next/server';
import { MEMBER_COOKIE, SESSION_MS, openToken, sealToken } from '@/lib/members/token';

/**
 * GET /api/belajar/link?t=…: the button in the sign-in email. A valid link
 * signs the phone in for six months and opens "Kelas Saya"; an expired or
 * broken one goes back to the sign-in screen with a note.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.MEMBER_SESSION_SECRET;
  const email = await openToken(req.nextUrl.searchParams.get('t'), 'link', secret);
  if (!email || !secret) {
    return NextResponse.redirect(new URL('/belajar?link=habis', req.url), 303);
  }
  const res = NextResponse.redirect(new URL('/belajar', req.url), 303);
  res.cookies.set(MEMBER_COOKIE, await sealToken(email, 'session', secret), {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_MS / 1000),
  });
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
