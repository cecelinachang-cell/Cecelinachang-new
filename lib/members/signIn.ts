import { NextResponse, type NextRequest } from 'next/server';
import { MEMBER_COOKIE, SESSION_MS, sealToken } from '@/lib/members/token';

/**
 * Sends the buyer to `path` signed in for six months: the one place that sets
 * the Kelas Saya cookie, whichever way they came in (email link, Google, or a
 * paid order on our order page).
 */
export async function redirectSignedIn(req: NextRequest, path: string, email: string, secret: string): Promise<NextResponse> {
  const res = NextResponse.redirect(new URL(path, req.url), 303);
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

/** Back to the sign-in screen with a note (`?masuk=<reason>`), signed in or not. */
export function redirectToSignIn(req: NextRequest, reason: string): NextResponse {
  const res = NextResponse.redirect(new URL(`/belajar?masuk=${encodeURIComponent(reason)}`, req.url), 303);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
