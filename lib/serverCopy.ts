// The server copy of a browser pixel event (Meta's Conversions API). The Meta
// script does not load for every visitor: ad blockers, some in-app browsers and
// strict privacy settings stop it, and then the visit never reached the ads.
// This posts the same event to our own server, which passes it on
// (app/api/meta, lib/metaEvent.ts). Both copies carry one event id, so Meta
// counts a visitor who sent both once.
//
// Only the standard events go this way. The custom funnel events (LP_Scroll…,
// the page test, OC_…) stay browser-only, so their counts stay comparable with
// the weeks before this existed.

import type { PixelEvent, PixelParams } from './pixels';

/** The hashed contact details, kept in memory for this page load only. */
let identity: { em?: string; ph?: string } = {};

export function rememberIdentity(emailHash: string | null, phoneHash: string | null): void {
  identity = { ...(emailHash ? { em: emailHash } : {}), ...(phoneHash ? { ph: phoneHash } : {}) };
}

export function newEventId(): string {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    // Older phones, or a page that is not https.
    return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Fire and forget: `keepalive` lets it finish when the tap leaves the page. */
export function sendServerCopy(event: PixelEvent, eventId: string, params: PixelParams = {}): void {
  try {
    const { pathname, href } = window.location;
    // The owner's admin, and the members area: nothing there is for the ads.
    if (pathname.startsWith('/admin') || pathname.startsWith('/belajar')) return;
    void fetch('/api/meta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        event,
        id: eventId,
        url: href,
        contentId: params.contentId,
        contentName: params.contentName,
        value: params.value,
        ...identity,
      }),
    }).catch(() => {});
  } catch {
    // Analytics must never break the page.
  }
}
