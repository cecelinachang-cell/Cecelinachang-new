import { afterEach, describe, expect, it, vi } from 'vitest';
import { lynkPurchaseEventId, trackPurchase } from './pixels';

describe('lynkPurchaseEventId', () => {
  it('matches the id the Lynk webhook sends to the Conversions API', () => {
    expect(lynkPurchaseEventId('0481f96ff032bb60b704c9f140f93c91')).toBe('lynk_0481f96ff032bb60b704c9f140f93c91');
  });
});

describe('trackPurchase', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends one Meta Purchase carrying the shared event id', () => {
    const fbq = vi.fn();
    vi.stubGlobal('window', { fbq });
    trackPurchase('abc12345', { contentId: 'bakso-sapi-premium', contentType: 'course', value: 599000 });
    expect(fbq).toHaveBeenCalledTimes(1);
    expect(fbq).toHaveBeenCalledWith(
      'track',
      'Purchase',
      expect.objectContaining({ content_ids: ['bakso-sapi-premium'], value: 599000, currency: 'IDR' }),
      { eventID: 'lynk_abc12345' },
    );
  });

  it('does nothing and does not throw without the pixel', () => {
    vi.stubGlobal('window', {});
    expect(() => trackPurchase('abc12345')).not.toThrow();
  });
});
