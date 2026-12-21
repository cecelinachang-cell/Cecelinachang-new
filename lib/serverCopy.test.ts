import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const fbq = vi.fn();

async function load(pathname: string, withPixel = true) {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', '1620000000001744');
  vi.stubGlobal('window', { ...(withPixel ? { fbq } : {}), location: { pathname, href: `https://www.cecelinachang.com${pathname}` } });
  vi.stubGlobal('fetch', fetchMock);
  return import('./pixels');
}
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)));

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response('{}'));
  fbq.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('server copy of the pixel events', () => {
  it('shares one event id with the browser copy', async () => {
    const { trackPixelEvent } = await load('/kursus/bakso-sapi-premium');
    trackPixelEvent('InitiateCheckout', { contentId: 'bakso-sapi-premium', value: 599000 });
    expect(sent()).toHaveLength(1);
    expect(fbq.mock.calls[0][3]).toEqual({ eventID: sent()[0].id });
    expect(sent()[0]).toMatchObject({ event: 'InitiateCheckout', contentId: 'bakso-sapi-premium', value: 599000 });
    expect(fetchMock.mock.calls[0][1].keepalive).toBe(true);
  });

  it('still goes out when the Meta script is blocked', async () => {
    const { trackPixelEvent, trackPageView } = await load('/kursus/bakso-sapi-premium', false);
    trackPageView(true);
    trackPixelEvent('ViewContent', { contentId: 'bakso-sapi-premium' });
    expect(sent().map((e) => e.event)).toEqual(['PageView', 'ViewContent']);
  });

  it('uses the snippet id for the first PageView and does not send that one twice in the browser', async () => {
    const { trackPageView } = await load('/');
    window.__pageViewId = 'from-the-snippet';
    trackPageView(true);
    expect(sent()[0].id).toBe('from-the-snippet');
    expect(fbq).not.toHaveBeenCalled();
    trackPageView(false);
    expect(fbq.mock.calls[0][3]).toEqual({ eventID: sent()[1].id });
    expect(sent()[1].id).not.toBe('from-the-snippet');
  });

  it('keeps custom funnel events in the browser only', async () => {
    const { trackPixelCustom } = await load('/kursus/bakso-sapi-premium');
    trackPixelCustom('LP_Scroll25', { contentId: 'bakso-sapi-premium' });
    expect(fbq).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends nothing from the members area or the admin', async () => {
    for (const path of ['/belajar', '/admin']) {
      const { trackPageView } = await load(path);
      trackPageView(false);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
