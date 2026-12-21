import { describe, expect, it } from 'vitest';
import { browserCopyEvent, newClickCookie } from './metaEvent';
import { sha256 } from './metaCapi';

const NOW = 1797000000000;
const PAGE = 'https://www.cecelinachang.com/kursus/bakso-sapi-premium';
const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile';

function req(headers: Record<string, string> = {}): Request {
  return new Request('https://www.cecelinachang.com/api/meta', {
    method: 'POST',
    headers: { 'user-agent': UA, 'x-forwarded-for': '36.70.1.2', ...headers },
  });
}
const view = { event: 'ViewContent', id: 'abcd-1234', url: PAGE, contentId: 'bakso-sapi-premium', contentName: 'Bakso', value: 599000 };

describe('browserCopyEvent', () => {
  it('builds the event with the browser id, page, IP and browser', () => {
    expect(browserCopyEvent(req(), { ...view, url: `${PAGE}?utm_source=fb#x` }, NOW)).toEqual({
      event_name: 'ViewContent',
      event_time: NOW / 1000,
      event_id: 'abcd-1234',
      action_source: 'website',
      event_source_url: PAGE,
      user_data: { client_user_agent: UA, client_ip_address: '36.70.1.2', country: [sha256('id')] },
      custom_data: { content_ids: ['bakso-sapi-premium'], content_type: 'product', content_name: 'Bakso', value: 599000, currency: 'IDR' },
    });
  });

  it('passes hashed contact details on, and never a raw one', () => {
    const em = sha256('ibu@gmail.com');
    const e = browserCopyEvent(req(), { ...view, em, ph: '081299990001' }, NOW)!;
    expect(e.user_data.em).toEqual([em]);
    expect(e.user_data.external_id).toEqual([em]);
    expect(e.user_data.ph).toBeUndefined();
  });

  it('keeps the ad click from the address when there is no cookie, and remembers it', () => {
    const e = browserCopyEvent(req(), { ...view, url: `${PAGE}?fbclid=IwAR_xyz-1234567` }, NOW)!;
    expect(e.user_data.fbc).toBe(`fb.1.${NOW}.IwAR_xyz-1234567`);
    expect(newClickCookie(req(), e)).toBe(`fb.1.${NOW}.IwAR_xyz-1234567`);
  });

  it('leaves an existing click cookie alone', () => {
    const r = req({ cookie: 'a=1; _fbc=fb.1.1797000000000.IwAR123abc' });
    const e = browserCopyEvent(r, view, NOW)!;
    expect(e.user_data.fbc).toBe('fb.1.1797000000000.IwAR123abc');
    expect(newClickCookie(r, e)).toBeNull();
  });

  it.each([
    ['a Purchase, which only a paid order may send', { ...view, event: 'Purchase' }],
    ['an unknown event', { ...view, event: 'LP_Scroll25' }],
    ['a page on another site', { ...view, url: 'https://evil.example/' }],
    ['a preview build', { ...view, url: 'https://cece-git-x.vercel.app/kursus' }],
    ['a malformed id', { ...view, id: '<x>' }],
    ['nothing', null],
  ])('refuses %s', (_, body) => {
    expect(browserCopyEvent(req(), body, NOW)).toBeNull();
  });

  it('refuses bots', () => {
    expect(browserCopyEvent(req({ 'user-agent': 'Googlebot/2.1' }), view, NOW)).toBeNull();
  });
});
