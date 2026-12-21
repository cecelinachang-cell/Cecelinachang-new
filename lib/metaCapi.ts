import { createHash } from 'node:crypto';
import { lynkPurchaseEventId, META_PIXEL_ID } from '@/lib/pixels';

/**
 * Purchase to Meta's Conversions API from our own server, for orders made on
 * our order page (/daftar).
 *
 * Why: Cece's Lynk-webhook Apps Script also sends Purchase, but it only knows
 * what Lynk tells it, and an order made through Lynk's API carries no ad
 * click id. Meta keeps the first copy of an event id, so a buyer who came
 * from an ad was credited to no ad (seen 12 Dec 2026: the test order reached
 * Meta as a server event with match quality 0.0/10). This copy carries what
 * the order page saw: the _fbc/_fbp cookies, IP, browser, and the hashed
 * email and phone.
 *
 * Same event id as the paid screen's browser Purchase (lynk_<orderId>), so
 * Meta counts one sale. Off until META_CAPI_TOKEN is set (a Conversions API
 * access token from Events Manager, pasted into Vercel by the owner).
 */

export const GRAPH_VERSION = 'v21.0';

/** What the order page knew about the buyer's visit, stored with the order. */
export interface ClickData {
  fbc: string | null;
  fbp: string | null;
  ip: string | null;
  userAgent: string | null;
  sourceUrl: string | null;
  /** sha256 of the WhatsApp number as 62…, never the number itself. */
  phoneHash: string | null;
}

export interface PaidOrder extends ClickData {
  orderId: string;
  email: string;
  courseSlug: string;
  value: number | null;
  paidAt: Date;
}

export function isCapiConfigured(): boolean {
  return Boolean(process.env.META_CAPI_TOKEN && META_PIXEL_ID);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

const COOKIE_RE = /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_.-]{1,500}$/;

function cookieValue(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      const v = decodeURIComponent(rest.join('='));
      return COOKIE_RE.test(v) ? v : null;
    }
  }
  return null;
}

/**
 * The click data from the request that creates the order. When the visitor
 * came from an ad but the pixel had not set _fbc yet, it is built from the
 * fbclid in the page address, as Meta describes.
 */
export function clickDataFrom(req: Request, phone: string, pageUrl: string | null, now = Date.now()): ClickData {
  const cookie = req.headers.get('cookie');
  let fbc = cookieValue(cookie, '_fbc');
  let sourceUrl: string | null = null;
  if (pageUrl) {
    try {
      const u = new URL(pageUrl);
      if (/(^|\.)cecelinachang\.com$|^localhost$/.test(u.hostname)) {
        sourceUrl = `${u.origin}${u.pathname}`;
        const fbclid = u.searchParams.get('fbclid');
        if (!fbc && fbclid && /^[A-Za-z0-9_-]{10,500}$/.test(fbclid)) fbc = `fb.1.${now}.${fbclid}`;
      }
    } catch {
      // Not a URL: no source and no click id from it.
    }
  }
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = (forwarded ? forwarded.split(',')[0].trim() : req.headers.get('x-real-ip')) || null;
  const digits = phone.replace(/\D/g, '');
  return {
    fbc,
    fbp: cookieValue(cookie, '_fbp'),
    ip: ip && ip.length <= 64 ? ip : null,
    userAgent: req.headers.get('user-agent')?.slice(0, 512) || null,
    sourceUrl,
    phoneHash: digits.length >= 9 ? sha256(digits) : null,
  };
}

/** The event as Meta's Conversions API expects it. */
export function purchaseEvent(o: PaidOrder) {
  const emailHash = sha256(o.email.trim().toLowerCase());
  const userData: Record<string, unknown> = {
    em: [emailHash],
    // The buyer's id for Meta (16 Dec 2026, from Ads Manager's "Get additional
    // conversions reported"): the same hashed email the order page's pixel
    // sends as external_id (lib/pixelMatch.ts), so both copies name one person.
    external_id: [emailHash],
    country: [sha256('id')],
  };
  if (o.phoneHash) userData.ph = [o.phoneHash];
  if (o.fbc) userData.fbc = o.fbc;
  if (o.fbp) userData.fbp = o.fbp;
  if (o.ip) userData.client_ip_address = o.ip;
  if (o.userAgent) userData.client_user_agent = o.userAgent;
  return {
    event_name: 'Purchase',
    event_time: Math.floor(o.paidAt.getTime() / 1000),
    event_id: lynkPurchaseEventId(o.orderId),
    action_source: 'website',
    ...(o.sourceUrl ? { event_source_url: o.sourceUrl } : {}),
    user_data: userData,
    custom_data: {
      currency: 'IDR',
      ...(o.value ? { value: o.value } : {}),
      content_ids: [o.courseSlug],
      content_type: 'product',
    },
  };
}

/** Sends one event. True when Meta accepted it. Never throws. */
export async function sendToMeta(event: { event_name: string }): Promise<boolean> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token || !META_PIXEL_ID) return false;
  const name = event.event_name;
  try {
    const body: Record<string, unknown> = { data: [event] };
    if (process.env.META_CAPI_TEST_CODE) body.test_event_code = process.env.META_CAPI_TEST_CODE;
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      // The token goes in the body, never in the address, so it stays out of logs.
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, access_token: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error(`Meta CAPI: ${name} refused (${res.status}): ${text.slice(0, 300)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`Meta CAPI: ${name} not sent:`, err instanceof Error ? err.message : err);
    return false;
  }
}

/** Sends one Purchase. True when Meta accepted it. Never throws. */
export function sendPurchase(o: PaidOrder): Promise<boolean> {
  return sendToMeta(purchaseEvent(o));
}
