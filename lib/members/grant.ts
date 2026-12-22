import { timingSafeEqual } from 'node:crypto';
import { classVideos } from '@/app/data/class-videos';
import { isEmailAddress } from '@/lib/members/token';

/** Checks for POST /api/belajar/tambah (classes given by Cece's Apps Script). */

/** One call stays well inside the 60 seconds; the script sends more in further calls. */
export const MAX_ITEMS = 300;

/** Constant-time check of "Bearer <key>"; with no key set (or a short one), nothing passes. */
export function keyMatches(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 24 || !header) return false;
  const got = Buffer.from(header);
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** One item, or null when the email, the class or the ref is not usable. Only classes that play on the site can be given. */
export function readItem(raw: unknown): { email: string; slug: string; ref: string | null; notify: boolean } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const email = typeof r.email === 'string' ? r.email.trim().toLowerCase() : '';
  const slug = typeof r.slug === 'string' ? r.slug : '';
  if (!isEmailAddress(email) || !classVideos[slug]?.length) return null;
  let ref: string | null = null;
  if (r.ref !== undefined && r.ref !== null && r.ref !== '') {
    if (typeof r.ref !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(r.ref)) return null;
    ref = r.ref;
  }
  return { email, slug, ref, notify: r.notify === true };
}
