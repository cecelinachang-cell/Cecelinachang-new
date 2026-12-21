import { clickDataFrom, sha256 } from '@/lib/metaCapi';

/**
 * Builds the Conversions API event for a server copy sent by the browser
 * (lib/serverCopy.ts, app/api/meta). Everything in the body is checked here:
 * the address is public. Purchase is not on the list; only a paid order in the
 * database sends one (lib/members/buyers.ts).
 */

const EVENTS = new Set(['PageView', 'ViewContent', 'InitiateCheckout', 'AddPaymentInfo', 'Lead', 'Contact', 'AddToCart']);
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const HASH_RE = /^[a-f0-9]{64}$/;
const BOT_RE = /bot\b|crawl|spider|facebookexternalhit|lighthouse|headless/i;
const MAX_VALUE = 100_000_000;

const text = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;

/** Null when it should not go to Meta: not ours, malformed, or a bot. */
export function browserCopyEvent(req: Request, body: unknown, now = Date.now()) {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (typeof b.event !== 'string' || !EVENTS.has(b.event)) return null;
  if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return null;

  const click = clickDataFrom(req, '', text(b.url, 4000) ?? null, now);
  // No source means the page is not on cecelinachang.com, such as a preview build.
  if (!click.sourceUrl || !click.userAgent || BOT_RE.test(click.userAgent)) return null;

  const userData: Record<string, unknown> = {
    client_user_agent: click.userAgent,
    country: [sha256('id')],
  };
  if (click.ip) userData.client_ip_address = click.ip;
  if (click.fbc) userData.fbc = click.fbc;
  if (click.fbp) userData.fbp = click.fbp;
  if (typeof b.em === 'string' && HASH_RE.test(b.em)) {
    userData.em = [b.em];
    userData.external_id = [b.em];
  }
  if (typeof b.ph === 'string' && HASH_RE.test(b.ph)) userData.ph = [b.ph];

  const contentId = text(b.contentId, 100);
  const contentName = text(b.contentName, 200);
  const value = typeof b.value === 'number' && b.value > 0 && b.value <= MAX_VALUE ? b.value : undefined;

  return {
    event_name: b.event,
    event_time: Math.floor(now / 1000),
    event_id: b.id,
    action_source: 'website',
    event_source_url: click.sourceUrl,
    user_data: userData,
    ...(contentId
      ? {
          custom_data: {
            content_ids: [contentId],
            content_type: 'product',
            ...(contentName ? { content_name: contentName } : {}),
            ...(value ? { value } : {}),
            currency: 'IDR',
          },
        }
      : {}),
  };
}

/**
 * The ad click id to remember, when the visitor came from an ad and Meta's
 * script did not store it. Without this the order page no longer knows which
 * ad brought the buyer. Null when the cookie is already there.
 */
export function newClickCookie(req: Request, event: NonNullable<ReturnType<typeof browserCopyEvent>>): string | null {
  const fbc = event.user_data.fbc;
  if (typeof fbc !== 'string' || /(?:^|;\s*)_fbc=/.test(req.headers.get('cookie') ?? '')) return null;
  return fbc;
}
