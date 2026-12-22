import { describe, expect, it } from 'vitest';
import { keyMatches, readItem } from '@/lib/members/grant';

const KEY = 'k'.repeat(32);

describe('keyMatches', () => {
  it('passes only the exact bearer key', () => {
    expect(keyMatches(`Bearer ${KEY}`, KEY)).toBe(true);
    expect(keyMatches(`Bearer ${KEY}x`, KEY)).toBe(false);
    expect(keyMatches(KEY, KEY)).toBe(false);
    expect(keyMatches(null, KEY)).toBe(false);
  });
  it('lets nothing through when no key, or a short one, is set', () => {
    expect(keyMatches('Bearer undefined', undefined)).toBe(false);
    expect(keyMatches('Bearer ', '')).toBe(false);
    expect(keyMatches('Bearer short', 'short')).toBe(false);
  });
});

describe('readItem', () => {
  it('reads a sale from a Lynk page', () => {
    expect(readItem({ email: ' Ibu@Gmail.com ', slug: 'lapis-legit', ref: 'abc_123', notify: true })).toEqual({
      email: 'ibu@gmail.com',
      slug: 'lapis-legit',
      ref: 'abc_123',
      notify: true,
    });
  });
  it('takes any email, not only Gmail, and needs no ref', () => {
    expect(readItem({ email: 'ibu@yahoo.co.id', slug: 'meat-pie' })).toEqual({ email: 'ibu@yahoo.co.id', slug: 'meat-pie', ref: null, notify: false });
  });
  it('refuses a bad email, an unknown class or an odd ref', () => {
    expect(readItem({ email: 'ibu', slug: 'meat-pie' })).toBeNull();
    expect(readItem({ email: 'ibu@gmail.com', slug: 'kelas-palsu' })).toBeNull();
    expect(readItem({ email: 'ibu@gmail.com', slug: 'meat-pie', ref: 'a b' })).toBeNull();
    expect(readItem(null)).toBeNull();
  });
});
