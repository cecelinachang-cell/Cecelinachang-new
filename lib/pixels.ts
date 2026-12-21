// Thin wrapper around the TikTok + Meta pixels. No-ops safely when the
// pixel scripts haven't loaded (env IDs absent, ad-blocker, SSR) so call
// sites never need to guard — see components/Pixels.tsx for the loader.

import { newEventId, sendServerCopy } from './serverCopy';

export type PixelEvent =
  | 'PageView'
  | 'ViewContent'
  | 'InitiateCheckout'
  // A payment code was made on our own order page (components/checkout).
  | 'AddPaymentInfo'
  | 'Lead'
  | 'Contact'
  | 'AddToCart';

export interface PixelParams {
  contentId?: string;
  contentName?: string;
  contentType?: 'course' | 'product';
  value?: number;
  currency?: 'IDR';
}

export const TIKTOK_PIXEL_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID || '';
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';
// The ID is public (it sits in every page's HTML), so it has a default here and
// works without a Vercel setting. Set the env var to point at another project.
export const CLARITY_PROJECT_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 'zvyfdbp36j';
// A dev server would otherwise feed test clicks into the live pixels and skew
// what the ad platforms optimise on -- .env.local carries real IDs. Set
// NEXT_PUBLIC_PIXEL_DEBUG=1 to load them locally when working on tracking.
const pixelsAllowedHere =
  process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_PIXEL_DEBUG === '1';
export const pixelsEnabled = pixelsAllowedHere && Boolean(TIKTOK_PIXEL_ID || META_PIXEL_ID);
export const clarityEnabled = pixelsAllowedHere && Boolean(CLARITY_PROJECT_ID);

declare global {
  interface Window {
    ttq?: {
      track: (event: string, params?: Record<string, unknown>) => void;
      page: () => void;
      /** Advanced matching, see lib/pixelMatch.ts. Hashed values only. */
      identify?: (data: Record<string, string>) => void;
    };
    fbq?: (...args: unknown[]) => void;
    /** Event id of this page load's first PageView, see components/Pixels.tsx. */
    __pageViewId?: string;
  }
}

/** "Rp 299.000" -> 299000. Returns undefined for anything that doesn't parse. */
export function parseIdr(price?: string | null): number | undefined {
  if (!price) return undefined;
  const digits = price.replace(/\D/g, '');
  if (!digits) return undefined;
  const value = Number(digits);
  return Number.isFinite(value) ? value : undefined;
}

// TikTok has no "Lead" standard event; it uses "SubmitForm". Everything
// else shares a name across both platforms.
const TIKTOK_EVENT_NAME: Partial<Record<PixelEvent, string>> = {
  Lead: 'SubmitForm',
};

export function trackPixelEvent(event: PixelEvent, params: PixelParams = {}): void {
  try {
    if (typeof window === 'undefined') return;
    if (process.env.NODE_ENV !== 'production') {
      console.debug('[pixel]', event, params);
    }

    const currency = params.currency || 'IDR';

    if (window.ttq) {
      const ttEvent = TIKTOK_EVENT_NAME[event] || event;
      window.ttq.track(ttEvent, {
        contents: [
          {
            content_id: params.contentId,
            content_name: params.contentName,
            content_type: params.contentType,
          },
        ],
        value: params.value,
        currency,
      });
    }

    // One id on the browser and the server copy, so Meta counts them once.
    const eventID = newEventId();
    if (window.fbq) {
      window.fbq(
        'track',
        event,
        {
          content_ids: params.contentId ? [params.contentId] : undefined,
          content_name: params.contentName,
          content_type: params.contentType,
          value: params.value,
          currency,
        },
        { eventID },
      );
    }
    if (pixelsEnabled && META_PIXEL_ID) sendServerCopy(event, eventID, params);
  } catch {
    // Analytics must never break the page.
  }
}

/**
 * PageView. On the first load the pixel's own snippet sends the browser copy
 * and only the server copy is sent here; after that, a page change inside the
 * site sends both.
 */
export function trackPageView(firstLoad: boolean): void {
  try {
    let eventID: string;
    if (firstLoad) {
      // Whichever runs first, this or the snippet, makes the shared id.
      eventID = window.__pageViewId ||= newEventId();
    } else {
      eventID = newEventId();
      window.ttq?.page();
      window.fbq?.('track', 'PageView', {}, { eventID });
    }
    if (pixelsEnabled && META_PIXEL_ID) sendServerCopy('PageView', eventID);
  } catch {
    // Analytics must never break navigation.
  }
}

/**
 * The Meta event id of a paid Lynk order. The Lynk webhook (Apps Script in
 * Cece's Google account) sends every Purchase to the Conversions API with this
 * same id, so Meta counts a browser and a server Purchase of one order once.
 */
export function lynkPurchaseEventId(orderId: string): string {
  return `lynk_${orderId}`;
}

/**
 * Browser Purchase for an order paid on our own order page (components/checkout).
 * Lynk's webhook sends the server copy but, for orders made through the API,
 * carries no ad click id; this browser copy does (the _fbc/_fbp cookies), and
 * the shared event id keeps it from counting twice. Meta only. Never throws.
 */
export function trackPurchase(orderId: string, params: PixelParams = {}): void {
  try {
    if (typeof window === 'undefined') return;
    if (process.env.NODE_ENV !== 'production') {
      console.debug('[pixel] Purchase', orderId, params);
    }
    window.fbq?.(
      'track',
      'Purchase',
      {
        content_ids: params.contentId ? [params.contentId] : undefined,
        content_name: params.contentName,
        content_type: params.contentType,
        value: params.value,
        currency: params.currency || 'IDR',
      },
      { eventID: lynkPurchaseEventId(orderId) },
    );
  } catch {
    // Analytics must never break the page.
  }
}

/**
 * Meta custom event (fbq trackCustom), for funnel diagnostics such as scroll
 * depth. Meta only: TikTok has no matching report. Never throws.
 */
export function trackPixelCustom(name: string, params: { contentId?: string; moment?: string } = {}): void {
  try {
    if (typeof window === 'undefined') return;
    if (process.env.NODE_ENV !== 'production') {
      console.debug('[pixel custom]', name, params);
    }
    window.fbq?.('trackCustom', name, {
      ...(params.contentId ? { content_ids: [params.contentId] } : {}),
      // Which moment opened the offer sheet (components/home/OfferPopup.tsx).
      ...(params.moment ? { moment: params.moment } : {}),
    });
  } catch {
    // Analytics must never break the page.
  }
}
