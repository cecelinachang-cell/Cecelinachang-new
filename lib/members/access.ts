/**
 * Which classes a buyer owns, for "Kelas Saya" (/belajar).
 *
 * The site keeps no buyer list of its own. Since the start, a buyer's access
 * has been the share of the class's Google Drive folder with their Gmail,
 * made by the Apps Script in Cece's Google account that Lynk's webhook calls.
 * That script also answers "which class folders can this email open?" (see
 * docs/members-apps-script.md), so the website follows Drive exactly: old
 * buyers, new buyers and anyone Cece adds by hand get in, and removing
 * someone from Drive removes them here too.
 *
 * Env: MEMBERS_ACCESS_URL (the script's web-app URL) and MEMBERS_ACCESS_KEY
 * (the shared secret the script checks). The email goes in the POST body,
 * never in the URL.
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

export function isAccessConfigured(): boolean {
  return Boolean(mockSlugs() || (process.env.MEMBERS_ACCESS_URL && process.env.MEMBERS_ACCESS_KEY));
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

  const url = process.env.MEMBERS_ACCESS_URL;
  const key = process.env.MEMBERS_ACCESS_KEY;
  if (!url || !key) return { state: 'unavailable' };

  const hit = cache.get(email);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return { state: 'ok', slugs: hit.slugs };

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
    if (!res.ok) return { state: 'unavailable' };
    const slugs = parseAccessReply(await res.json().catch(() => null));
    if (!slugs) return { state: 'unavailable' };
    if (cache.size > 2000) cache.clear();
    cache.set(email, { at: Date.now(), slugs });
    return { state: 'ok', slugs };
  } catch {
    return { state: 'unavailable' };
  }
}
