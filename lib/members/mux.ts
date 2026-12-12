import { createPrivateKey, createSign, type KeyObject } from 'node:crypto';

/**
 * Signed playback for class videos on Mux. Every asset uses the "signed"
 * playback policy, so a bare playback ID plays nothing: the page makes a
 * short-lived token for the signed-in buyer, and a copied link stops working
 * when it expires.
 *
 * Env (from Mux → Settings → Signing Keys, pasted into Vercel by the owner):
 * MUX_SIGNING_KEY_ID, and MUX_SIGNING_KEY_PRIVATE (the base64 private key
 * exactly as Mux shows it).
 */

export interface PlaybackTokens {
  playback: string;
  thumbnail: string;
  storyboard: string;
}

/** Long enough to finish a class with pauses, short enough that a shared link dies the same day. */
export const TOKEN_SECONDS = 6 * 60 * 60;

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

let cachedKey: { raw: string; key: KeyObject } | null = null;

function signingKey(): { id: string; key: KeyObject } | null {
  const id = process.env.MUX_SIGNING_KEY_ID;
  const raw = process.env.MUX_SIGNING_KEY_PRIVATE;
  if (!id || !raw) return null;
  if (cachedKey?.raw !== raw) {
    const pem = raw.includes('BEGIN') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    cachedKey = { raw, key: createPrivateKey(pem) };
  }
  return { id, key: cachedKey.key };
}

export function isMuxSigningConfigured(): boolean {
  return Boolean(process.env.MUX_SIGNING_KEY_ID && process.env.MUX_SIGNING_KEY_PRIVATE);
}

export function signMuxToken(playbackId: string, audience: 'v' | 't' | 's', keyId: string, key: KeyObject, now = Date.now()): string {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: keyId }));
  const payload = base64url(
    JSON.stringify({ sub: playbackId, aud: audience, exp: Math.floor(now / 1000) + TOKEN_SECONDS, kid: keyId }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  return `${header}.${payload}.${base64url(signer.sign(key))}`;
}

/** Tokens for one video, or null when signing is not set up (the page then shows the Drive fallback). */
export function playbackTokens(playbackId: string, now = Date.now()): PlaybackTokens | null {
  const signing = signingKey();
  if (!signing) return null;
  return {
    playback: signMuxToken(playbackId, 'v', signing.id, signing.key, now),
    thumbnail: signMuxToken(playbackId, 't', signing.id, signing.key, now),
    storyboard: signMuxToken(playbackId, 's', signing.id, signing.key, now),
  };
}
