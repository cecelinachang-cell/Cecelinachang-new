import { NextRequest } from 'next/server';
import { getOwnedSlugs } from '@/lib/members/access';
import { GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, exchangeGoogleCode } from '@/lib/members/google';
import { redirectSignedIn, redirectToSignIn } from '@/lib/members/signIn';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

/**
 * GET /api/belajar/google/callback: Google sends the buyer back here. Signs
 * them in when the Google account's Gmail owns at least one class; otherwise
 * back to the sign-in screen with a plain note (the address never goes in the URL).
 */
export async function GET(req: NextRequest) {
  const done = (res: Awaited<ReturnType<typeof redirectSignedIn>>) => {
    res.cookies.set(GOOGLE_STATE_COOKIE, '', { path: '/api/belajar/google', maxAge: 0 });
    return res;
  };
  if (isRateLimited(`kelas-google:${getClientIp(req)}`, 12, 10 * 60_000)) return done(redirectToSignIn(req, 'google-gagal'));

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const secret = process.env.MEMBER_SESSION_SECRET;
  const params = req.nextUrl.searchParams;
  const [state, verifier] = (req.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? '').split('.');
  const code = params.get('code');

  // The buyer pressed "Batal" on Google's screen: just back to sign-in, no error.
  if (params.get('error')) return done(redirectToSignIn(req, 'google-batal'));
  if (!clientId || !clientSecret || !secret || !code || !state || !verifier || params.get('state') !== state) {
    return done(redirectToSignIn(req, 'google-gagal'));
  }

  const email = await exchangeGoogleCode({
    code,
    verifier,
    redirectUri: `${req.nextUrl.origin}${GOOGLE_CALLBACK_PATH}`,
    clientId,
    clientSecret,
  });
  if (!email) return done(redirectToSignIn(req, 'google-gagal'));

  const access = await getOwnedSlugs(email, { fresh: true });
  if (access.state !== 'ok') return done(redirectToSignIn(req, 'google-gagal'));
  if (access.slugs.length === 0) return done(redirectToSignIn(req, 'google-kosong'));

  return done(await redirectSignedIn(req, '/belajar', email, secret));
}
