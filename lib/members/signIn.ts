import { NextResponse, type NextRequest } from 'next/server';
import { MEMBER_COOKIE, SESSION_MS, sealToken } from '@/lib/members/token';

/** A class slug as the site writes them (bakso-sapi-premium); anything else is ignored. */
export function isClassSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 60;
}

/** Where a buyer lands after signing in for one class: straight to its video, else the class list. */
export function classPath(slug: unknown): string {
  return isClassSlug(slug) ? `/belajar/${slug}` : '/belajar?cek=1';
}

/** The Kelas Saya cookie, six months: the one place that sets it, whichever way the buyer came in. */
async function setMemberCookie(res: NextResponse, req: NextRequest, email: string, secret: string): Promise<NextResponse> {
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

/**
 * Sends the buyer to `path` signed in for six months (email link, Google, or
 * a paid order on our order page).
 */
export async function redirectSignedIn(req: NextRequest, path: string, email: string, secret: string): Promise<NextResponse> {
  return setMemberCookie(NextResponse.redirect(new URL(path, req.url), 303), req, email, secret);
}

/** The same sign-in for a call from the page itself: the cookie, and where the video is. */
export async function jsonSignedIn(req: NextRequest, href: string, email: string, secret: string): Promise<NextResponse> {
  return setMemberCookie(NextResponse.json({ ok: true, href }), req, email, secret);
}

/** Back to the sign-in screen with a note (`?masuk=<reason>`), signed in or not. */
export function redirectToSignIn(req: NextRequest, reason: string): NextResponse {
  const res = NextResponse.redirect(new URL(`/belajar?masuk=${encodeURIComponent(reason)}`, req.url), 303);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
