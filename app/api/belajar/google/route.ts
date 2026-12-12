import { NextRequest, NextResponse } from 'next/server';
import {
  GOOGLE_CALLBACK_PATH,
  GOOGLE_STATE_COOKIE,
  GOOGLE_STATE_SECONDS,
  googleAuthUrl,
  pkceChallenge,
  randomToken,
} from '@/lib/members/google';
import { redirectToSignIn } from '@/lib/members/signIn';

/**
 * GET /api/belajar/google: the "Masuk dengan Google" button. Remembers a
 * one-time state and PKCE verifier in a short cookie, then hands over to
 * Google's account picker.
 */
export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) return redirectToSignIn(req, 'google-gagal');

  const state = randomToken(24);
  const verifier = randomToken(48);
  const redirectUri = `${req.nextUrl.origin}${GOOGLE_CALLBACK_PATH}`;
  const res = NextResponse.redirect(googleAuthUrl({ clientId, redirectUri, state, challenge: await pkceChallenge(verifier) }), 303);
  res.cookies.set(GOOGLE_STATE_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/api/belajar/google',
    maxAge: GOOGLE_STATE_SECONDS,
  });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
