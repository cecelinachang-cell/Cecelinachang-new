import { checkOpenOrdersFor, isBuyerListConfigured, ownedFromBuyerList } from '@/lib/members/buyers';

/**
 * Which classes a buyer owns, for "Kelas Saya" (/belajar). Two sources:
 *
 * 1. The site's own buyer list (lib/members/buyers.ts): everyone who bought on
 *    our order page since Dec 2026. Any email works. Before reading it, the
 *    buyer's unpaid orders (usually none) are checked with Lynk, so someone
 *    who paid and left still gets in the moment they sign in.
 * 2. Optional: Cece's Apps Script, which answers "which class folders can
 *    this email open in Google Drive?" (docs/members-apps-script.md). Only
 *    when MEMBERS_ACCESS_URL and MEMBERS_ACCESS_KEY are set; without them,
 *    buyers from before the buyer list keep using Drive as they always have.
 *    The email goes in the POST body, never in the URL.
 *
 * If a source that is set up cannot answer, the result is "unavailable", so a
 * buyer is told to try again later rather than that they own nothing.
 *
 * Preview only: MEMBERS_MOCK_SLUGS ("bakso-sapi-premium,otak-otak") makes
 * every signed-in email own those classes. Ignored on Production.
 */

export type AccessResult = { state: 'ok'; slugs: string[] } | { state: 'unavailable' };

const TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { at: number; slugs: string[] }>();

export function isProduction(): boolean {
  return process.env.VERCEL_ENV === 'production';
}

export function mockSlugs(): string[] | null {
  const raw = process.env.MEMBERS_MOCK_SLUGS;
  if (!raw || isProduction()) return null;
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

function isAppsScriptConfigured(): boolean {
  return Boolean(process.env.MEMBERS_ACCESS_URL && process.env.MEMBERS_ACCESS_KEY);
}

export function isAccessConfigured(): boolean {
  return Boolean(mockSlugs() || isBuyerListConfigured() || isAppsScriptConfigured());
}

/** Reads the script's answer: { ok: true, slugs: [...] }. Anything else is "unavailable". */
export function parseAccessReply(body: unknown): string[] | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (b.ok !== true || !Array.isArray(b.slugs)) return null;
  return b.slugs.filter((s): s is string => typeof s === 'string' && /^[a-z0-9-]{1,80}$/.test(s));
}

export async function getOwnedSlugs(email: string, { fresh = false } = {}): Promise<AccessResult> {
  const mock = mockSlugs();
  if (mock) return { state: 'ok', slugs: mock };
  if (!isAccessConfigured()) return { state: 'unavailable' };

  const slugs = new Set<string>();
  if (isBuyerListConfigured()) {
    try {
      await checkOpenOrdersFor(email);
      for (const slug of await ownedFromBuyerList(email)) slugs.add(slug);
    } catch (err) {
      console.error('Buyer list unavailable:', err instanceof Error ? err.message : err);
      return { state: 'unavailable' };
    }
  }
  if (isAppsScriptConfigured()) {
    const fromDrive = await ownedInDrive(email, fresh);
    if (!fromDrive) return { state: 'unavailable' };
    for (const slug of fromDrive) slugs.add(slug);
  }
  return { state: 'ok', slugs: [...slugs] };
}

/** The Apps Script's answer for this email (cached 5 minutes), or null when it cannot answer. */
async function ownedInDrive(email: string, fresh: boolean): Promise<string[] | null> {
  const url = process.env.MEMBERS_ACCESS_URL;
  const key = process.env.MEMBERS_ACCESS_KEY;
  if (!url || !key) return null;

  const hit = cache.get(email);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.slugs;

  try {
    // Apps Script answers a POST with a redirect to the result; fetch follows it.
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ key, email }),
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const slugs = parseAccessReply(await res.json().catch(() => null));
    if (!slugs) return null;
    if (cache.size > 2000) cache.clear();
    cache.set(email, { at: Date.now(), slugs });
    return slugs;
  } catch {
    return null;
  }
}
