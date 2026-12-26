import { describe, expect, it } from 'vitest';
import { OFFICIAL_NUMBERS, WHATSAPP_NUMBER } from '@/lib/links';
import { STORE } from '@/lib/localStore';

describe('official numbers', () => {
  it('lists the number behind every WhatsApp button, each number once', () => {
    const intl = OFFICIAL_NUMBERS.map((n) => n.display.replace(/\D/g, '').replace(/^0/, '62'));
    expect(intl).toContain(WHATSAPP_NUMBER);
    expect(OFFICIAL_NUMBERS.map((n) => n.display)).toContain(STORE.phoneDisplay);
    expect(new Set(intl).size).toBe(OFFICIAL_NUMBERS.length);
    for (const n of intl) expect(n).toMatch(/^628\d{8,11}$/);
  });
});
