import { describe, expect, it } from 'vitest';
import { clickDataFrom, purchaseEvent, sha256 } from './metaCapi';

function req(headers: Record<string, string>): Request {
  return new Request('https://www.cecelinachang.com/api/checkout', { method: 'POST', headers });
}

describe('clickDataFrom', () => {
  it('reads the pixel cookies, IP and browser, and hashes the phone', () => {
    const c = clickDataFrom(
      req({
        cookie: 'a=1; _fbc=fb.1.1797000000000.IwAR123abc; _fbp=fb.1.1797000000000.123456789',
        'x-forwarded-for': '36.70.1.2, 10.0.0.1',
        'user-agent': 'Mozilla/5.0 (Linux; Android 14)',
      }),
      '6281200000000',
      'https://www.cecelinachang.com/daftar/bakso-sapi-premium?utm_source=fb',
    );
    expect(c).toEqual({
      fbc: 'fb.1.1797000000000.IwAR123abc',
      fbp: 'fb.1.1797000000000.123456789',
      ip: '36.70.1.2',
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
      sourceUrl: 'https://www.cecelinachang.com/daftar/bakso-sapi-premium',
      phoneHash: sha256('6281200000000'),
    });
  });

  it('builds fbc from an fbclid in the page address when the cookie is missing', () => {
    const c = clickDataFrom(req({}), '62812', 'https://www.cecelinachang.com/daftar/bakso-sapi-premium?fbclid=IwAR_xyz-1234567', 1797000000000);
    expect(c.fbc).toBe('fb.1.1797000000000.IwAR_xyz-1234567');
    expect(c.phoneHash).toBeNull();
  });

  it('ignores malformed cookies and pages from other sites', () => {
    const c = clickDataFrom(req({ cookie: '_fbc=<script>; _fbp=x' }), '6281234567890', 'https://evil.example/?fbclid=IwAR1234567890');
    expect(c.fbc).toBeNull();
    expect(c.fbp).toBeNull();
    expect(c.sourceUrl).toBeNull();
  });
});

describe('purchaseEvent', () => {
  it('matches the browser Purchase id and hashes the email', () => {
    const e = purchaseEvent({
      orderId: 'ord_123',
      email: ' Ibu@Gmail.com ',
      courseSlug: 'bakso-sapi-premium',
      value: 599000,
      paidAt: new Date('2026-12-12T08:53:00Z'),
      fbc: 'fb.1.1.abc',
      fbp: null,
      ip: '36.70.1.2',
      userAgent: 'UA',
      sourceUrl: null,
      phoneHash: 'h',
    });
    expect(e.event_id).toBe('lynk_ord_123');
    expect(e.event_time).toBe(Math.floor(Date.parse('2026-12-12T08:53:00Z') / 1000));
    expect(e.user_data).toEqual({
      em: [sha256('ibu@gmail.com')],
      external_id: [sha256('ibu@gmail.com')],
      country: [sha256('id')],
      ph: ['h'],
      fbc: 'fb.1.1.abc',
      client_ip_address: '36.70.1.2',
      client_user_agent: 'UA',
    });
    expect(e.custom_data).toEqual({ currency: 'IDR', value: 599000, content_ids: ['bakso-sapi-premium'], content_type: 'product' });
    expect('event_source_url' in e).toBe(false);
  });
});
