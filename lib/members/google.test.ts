import { describe, expect, it } from 'vitest';
import { emailFromIdToken, googleAuthUrl, isInAppBrowser, pkceChallenge } from './google';

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (claims: Record<string, unknown>) => `${b64url({ alg: 'RS256' })}.${b64url(claims)}.sig`;
const NOW = 1_800_000_000_000;
const good = { iss: 'https://accounts.google.com', aud: 'client-1', exp: NOW / 1000 + 600, email: 'Ibu.Contoh@Gmail.com', email_verified: true };

describe('emailFromIdToken', () => {
  it('returns the verified address, lower case', () => {
    expect(emailFromIdToken(token(good), 'client-1', NOW)).toBe('ibu.contoh@gmail.com');
  });

  it('refuses another app, another issuer, an expired or unverified token', () => {
    expect(emailFromIdToken(token({ ...good, aud: 'someone-else' }), 'client-1', NOW)).toBeNull();
    expect(emailFromIdToken(token({ ...good, iss: 'https://evil.example' }), 'client-1', NOW)).toBeNull();
    expect(emailFromIdToken(token({ ...good, exp: NOW / 1000 - 1 }), 'client-1', NOW)).toBeNull();
    expect(emailFromIdToken(token({ ...good, email_verified: false }), 'client-1', NOW)).toBeNull();
    expect(emailFromIdToken('not-a-token', 'client-1', NOW)).toBeNull();
    expect(emailFromIdToken(undefined, 'client-1', NOW)).toBeNull();
  });
});

describe('isInAppBrowser', () => {
  it('spots the built-in browsers Google refuses', () => {
    const instagram =
      'Mozilla/5.0 (Linux; Android 13; SM-A145F Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 312.0';
    const facebookIos =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]';
    const androidWebView = 'Mozilla/5.0 (Linux; Android 12; RMX3261; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0 Mobile Safari/537.36';
    for (const ua of [instagram, facebookIos, androidWebView]) expect(isInAppBrowser(ua)).toBe(true);
  });

  it('lets Chrome and Safari through', () => {
    const chrome = 'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
    const safari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1';
    expect(isInAppBrowser(chrome)).toBe(false);
    expect(isInAppBrowser(safari)).toBe(false);
    expect(isInAppBrowser(null)).toBe(false);
  });
});

describe('googleAuthUrl', () => {
  it('asks only for the email, with PKCE and the account picker', async () => {
    const url = new URL(googleAuthUrl({ clientId: 'c', redirectUri: 'https://x.test/cb', state: 's', challenge: await pkceChallenge('v') }));
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('scope')).toBe('openid email');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('prompt')).toBe('select_account');
  });
});
