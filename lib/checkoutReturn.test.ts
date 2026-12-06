import { describe, expect, it } from 'vitest';
import {
  CHECKOUT_TAP_MAX_AGE_MS,
  CHECKOUT_TAP_MIN_AGE_MS,
  formHelpMessage,
  parseCheckoutTap,
  shouldOfferHelp,
} from './checkoutReturn';

const slug = 'bakso-sapi-premium';
const at = 1_800_000_000_000;

describe('shouldOfferHelp', () => {
  it('offers help to someone who comes back after opening the checkout', () => {
    expect(shouldOfferHelp({ slug, at }, slug, at + 60_000)).toBe(true);
  });

  it('stays quiet when nobody tapped, or the tap was for another class', () => {
    expect(shouldOfferHelp(null, slug, at)).toBe(false);
    expect(shouldOfferHelp({ slug: 'lapis-legit', at }, slug, at + 60_000)).toBe(false);
  });

  it('waits a moment after the tap, and forgets the tap after three days', () => {
    expect(shouldOfferHelp({ slug, at }, slug, at + CHECKOUT_TAP_MIN_AGE_MS - 1)).toBe(false);
    expect(shouldOfferHelp({ slug, at }, slug, at + CHECKOUT_TAP_MIN_AGE_MS)).toBe(true);
    expect(shouldOfferHelp({ slug, at }, slug, at + CHECKOUT_TAP_MAX_AGE_MS + 1)).toBe(false);
  });

  it('does not come back once closed, until the visitor taps pay again', () => {
    expect(shouldOfferHelp({ slug, at, closedAt: at + 5_000 }, slug, at + 60_000)).toBe(false);
    expect(shouldOfferHelp({ slug, at: at + 10_000, closedAt: at + 5_000 }, slug, at + 60_000)).toBe(true);
  });
});

describe('parseCheckoutTap', () => {
  it('reads what the page stored', () => {
    expect(parseCheckoutTap(JSON.stringify({ slug, at }))).toEqual({ slug, at });
    expect(parseCheckoutTap(JSON.stringify({ slug, at, closedAt: at + 1 }))).toEqual({ slug, at, closedAt: at + 1 });
    expect(parseCheckoutTap(JSON.stringify({ slug, at, seen: true }))).toEqual({ slug, at, seen: true });
    expect(parseCheckoutTap(JSON.stringify({ slug, at, seen: 'yes' }))).toEqual({ slug, at });
  });

  it('ignores anything else', () => {
    for (const raw of [null, undefined, '', 'x', 'null', '{}', '{"slug":1,"at":2}', '{"slug":"a","at":"b"}']) {
      expect(parseCheckoutTap(raw)).toBeNull();
    }
  });
});

describe('formHelpMessage', () => {
  it('names the class and the price, and ends where the visitor types their name', () => {
    const text = formHelpMessage('Kelas Bakso Sapi Premium', 'Rp 599.000');
    expect(text).toContain('Kelas Bakso Sapi Premium (Rp 599.000)');
    expect(text).toContain('formulir pembayarannya');
    expect(text.endsWith('Nama saya: ')).toBe(true);
  });
});
