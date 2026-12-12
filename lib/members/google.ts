/**
 * "Masuk dengan Google" for Kelas Saya. On an Android phone the buyer taps
 * the Google account already on the phone: nothing to type, no email to find.
 * Class access is already tied to the buyer's Gmail (the Drive share), so the
 * Google account's address is all we need.
 *
 * Plain OAuth 2.0 code flow with PKCE, scope `openid email`. The ID token
 * comes straight from Google's token endpoint over TLS, so its claims are
 * trusted without fetching Google's keys (OpenID Connect Core 3.1.3.7).
 *
 * Env (Google Cloud → APIs & Services → Credentials → OAuth client ID, type
 * "Web application", pasted into Vercel by the owner): GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET. The redirect URI to register is
 * <site>/api/belajar/google/callback for every domain the site answers on.
 */

export const GOOGLE_STATE_COOKIE = 'cece_kelas_google';
export const GOOGLE_STATE_SECONDS = 10 * 60;
export const GOOGLE_CALLBACK_PATH = '/api/belajar/google/callback';

export function isGoogleSignInConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/**
 * Google refuses sign-in inside apps' built-in browsers ("disallowed_useragent"):
 * Facebook, Instagram, LINE, WeChat, and any Android WebView. On iPhone, an
 * in-app browser drops the "Safari/" token. Buyers who open the site from
 * these get the email link instead of a button that would fail.
 */
export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  const ua = userAgent ?? '';
  if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|BytedanceWebview|; wv\)/i.test(ua)) return true;
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) return true;
  return false;
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function pkceChallenge(verifier: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

export function googleAuthUrl(opts: { clientId: string; redirectUri: string; state: string; challenge: string }): string {
  const q = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: 'openid email',
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
    // Show the account list even with one account: a buyer with two Gmails picks the one they bought with.
    prompt: 'select_account',
    hl: 'id',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** The verified Gmail address inside Google's ID token, or null if anything is off. */
export function emailFromIdToken(idToken: unknown, clientId: string, now = Date.now()): string | null {
  if (typeof idToken !== 'string') return null;
  const part = idToken.split('.')[1];
  if (!part) return null;
  try {
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>;
    if (json.iss !== 'https://accounts.google.com' && json.iss !== 'accounts.google.com') return null;
    if (json.aud !== clientId) return null;
    if (typeof json.exp !== 'number' || json.exp * 1000 <= now) return null;
    if (json.email_verified !== true && json.email_verified !== 'true') return null;
    if (typeof json.email !== 'string' || !json.email.includes('@')) return null;
    return json.email.trim().toLowerCase();
  } catch {
    return null;
  }
}

/** Trades the code from Google's redirect for the buyer's verified email. */
export async function exchangeGoogleCode(opts: {
  code: string;
  verifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<string | null> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: opts.code,
        client_id: opts.clientId,
        client_secret: opts.clientSecret,
        redirect_uri: opts.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: opts.verifier,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as { id_token?: unknown } | null;
    return emailFromIdToken(json?.id_token, opts.clientId);
  } catch {
    return null;
  }
}
