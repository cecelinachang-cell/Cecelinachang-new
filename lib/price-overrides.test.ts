import { describe, expect, it } from 'vitest';
import { withPriceOverride } from './price-overrides';

describe('withPriceOverride', () => {
  it('sets Bakso to Rp 599.000 and drops any struck price', () => {
    const c = withPriceOverride({ slug: 'bakso-sapi-premium', price: 'Rp 499.000', originalPrice: 'Rp 699.000' });
    expect(c.price).toBe('Rp 599.000');
    expect(c.originalPrice).toBeUndefined();
  });
  it('sets Go Hiong Roll to Rp 299.000', () => {
    expect(withPriceOverride({ slug: 'go-hiong-roll', price: 'Rp 199.000' }).price).toBe('Rp 299.000');
  });
  it('sets Mocha & Pandan Sponge Cake to Rp 399.000', () => {
    expect(withPriceOverride({ slug: 'mocha-pandan-sponge', price: 'Rp 299.000' }).price).toBe('Rp 399.000');
  });
  it('leaves other courses alone', () => {
    const c = { slug: 'lapis-legit', price: 'Rp 699.000' };
    expect(withPriceOverride(c)).toBe(c);
  });
});
