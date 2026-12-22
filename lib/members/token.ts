/**
 * Sealed tokens for "Kelas Saya" (/belajar): the sign-in link in the email and
 * the session cookie. Both carry the buyer's email, so they are encrypted
 * (AES-256-GCM), not just signed: the link and the cookie never show the
 * address in plain text. Web Crypto only, so this runs in route handlers,
 * server components and middleware alike.
 *
 * The key comes from MEMBER_SESSION_SECRET. Changing it signs every buyer out
 * and voids every sign-in link already sent.
 */

export const MEMBER_COOKIE = 'cece_kelas';
/** A phone stays signed in for about six months. */
export const SESSION_MS = 180 * 24 * 60 * 60 * 1000;
/** A sign-in link works for one hour after it is sent. */
export const LINK_MS = 60 * 60 * 1000;

/** 'stop' is the no-more-email link in the announcement email: it can never sign anyone in. */
export type TokenPurpose = 'session' | 'link' | 'stop';

interface Payload {
  e: string; // email, lower case
  p: TokenPurpose;
  x: number; // expires at, ms since epoch
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function keyFor(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`kelas-saya:${secret}`));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The sign-in link in the "kelas siap" email after a purchase: the buyer may open it days later. */
export const READY_LINK_MS = 7 * 24 * 60 * 60 * 1000;

/** The no-more-email link keeps working for a year. */
export const STOP_LINK_MS = 365 * 24 * 60 * 60 * 1000;

export async function sealToken(
  email: string,
  purpose: TokenPurpose,
  secret: string,
  now = Date.now(),
  ttlMs = purpose === 'session' ? SESSION_MS : LINK_MS,
): Promise<string> {
  const payload: Payload = { e: normalizeEmail(email), p: purpose, x: now + ttlMs };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(secret), encoder.encode(JSON.stringify(payload))),
  );
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv);
  out.set(sealed, iv.length);
  return toBase64Url(out);
}

/** The email inside a valid, unexpired token of the given purpose, or null. */
export async function openToken(
  token: string | undefined | null,
  purpose: TokenPurpose,
  secret: string | undefined,
  now = Date.now(),
): Promise<string | null> {
  if (!token || !secret || token.length > 2000) return null;
  const bytes = fromBase64Url(token);
  if (!bytes || bytes.length < 13 + 16) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12) },
      await keyFor(secret),
      bytes.slice(12),
    );
    const payload = JSON.parse(decoder.decode(plain)) as Partial<Payload>;
    if (payload.p !== purpose || typeof payload.e !== 'string' || typeof payload.x !== 'number') return null;
    if (payload.x <= now) return null;
    return payload.e;
  } catch {
    return null;
  }
}

/**
 * The order pass: made when our order page creates a Lynk order, kept only in
 * that buyer's browser, and traded for a session once Lynk says the order is
 * PAID (app/api/belajar/pesanan). It ties the order to the Gmail typed on the
 * form, so the paid screen can sign the buyer in with no email step and the
 * site still keeps no buyer list.
 */
export const ORDER_PASS_MS = 3 * 24 * 60 * 60 * 1000;
const ORDER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export async function sealOrderPass(email: string, orderId: string, secret: string, now = Date.now()): Promise<string> {
  // Same sealing as sealToken, with p: 'order', so a pass can never open as a session or a link.
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = JSON.stringify({ e: normalizeEmail(email), o: orderId, p: 'order', x: now + ORDER_PASS_MS });
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(secret), encoder.encode(body)));
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv);
  out.set(sealed, iv.length);
  return toBase64Url(out);
}

export async function openOrderPass(
  token: string | undefined | null,
  secret: string | undefined,
  now = Date.now(),
): Promise<{ email: string; orderId: string } | null> {
  if (!token || !secret || token.length > 2000) return null;
  const bytes = fromBase64Url(token);
  if (!bytes || bytes.length < 13 + 16) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, await keyFor(secret), bytes.slice(12));
    const v = JSON.parse(decoder.decode(plain)) as { e?: unknown; o?: unknown; p?: unknown; x?: unknown };
    if (v.p !== 'order' || typeof v.e !== 'string' || typeof v.o !== 'string' || typeof v.x !== 'number') return null;
    if (v.x <= now || !ORDER_ID_RE.test(v.o) || !isEmailAddress(v.e)) return null;
    return { email: v.e, orderId: v.o };
  } catch {
    return null;
  }
}

/** Any address with one @ and a dot after it. Most buyers use Gmail, but old students may not. */
export function isEmailAddress(email: string): boolean {
  const e = normalizeEmail(email);
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e);
}
