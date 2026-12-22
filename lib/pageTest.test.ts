import { describe, expect, it } from 'vitest';
import { PAGE_TEST_COOKIE, choosePageArm, isPageTestOn, pageTestEvent, readPageArmCookie } from './pageTest';

describe('choosePageArm', () => {
  it('deals new visitors lama or baru by the coin flip and saves it', () => {
    expect(choosePageArm(null, null, () => 0.2)).toEqual({ arm: 'lama', fresh: true });
    expect(choosePageArm(null, null, () => 0.7)).toEqual({ arm: 'baru', fresh: true });
    expect(choosePageArm(null, null, () => 0.4999).arm).toBe('lama');
    expect(choosePageArm(null, null, () => 0.5).arm).toBe('baru');
  });

  it('keeps a returning visitor on the same page', () => {
    expect(choosePageArm(null, 'baru', () => 0.1)).toEqual({ arm: 'baru', fresh: false });
    expect(choosePageArm(null, 'lama', () => 0.9)).toEqual({ arm: 'lama', fresh: false });
  });

  it('ignores the cookie values of the old A/B/C test', () => {
    expect(choosePageArm(null, 'a', () => 0.9)).toEqual({ arm: 'baru', fresh: true });
    expect(choosePageArm(null, 'c', () => 0.1)).toEqual({ arm: 'lama', fresh: true });
  });

  it('lets ?lp= force a page, and only rewrites the cookie when it changes', () => {
    expect(choosePageArm('lama', 'baru')).toEqual({ arm: 'lama', fresh: true });
    expect(choosePageArm('BARU', 'baru')).toEqual({ arm: 'baru', fresh: false });
    expect(choosePageArm('c', null, () => 0.9)).toEqual({ arm: 'baru', fresh: true });
  });
});

describe('readPageArmCookie', () => {
  it('finds the arm among other cookies', () => {
    expect(readPageArmCookie(`_fbp=fb.1.2.3; ${PAGE_TEST_COOKIE}=lama; lp_ab=c`)).toBe('lama');
    expect(readPageArmCookie(`${PAGE_TEST_COOKIE}=baru`)).toBe('baru');
  });

  it('is null outside the test or for junk', () => {
    expect(readPageArmCookie('lp_ab=a')).toBeNull();
    expect(readPageArmCookie(`${PAGE_TEST_COOKIE}=x`)).toBeNull();
    expect(readPageArmCookie('')).toBeNull();
    expect(readPageArmCookie(undefined)).toBeNull();
  });
});

describe('page test setup', () => {
  it('is over: no class is in the test', () => {
    expect(isPageTestOn('bakso-sapi-premium')).toBe(false);
    expect(isPageTestOn('otak-otak')).toBe(false);
  });

  it('names the Meta events per page', () => {
    expect(pageTestEvent('View', 'lama')).toBe('LP_View_LAMA');
    expect(pageTestEvent('Checkout', 'baru')).toBe('LP_Checkout_BARU');
    expect(pageTestEvent('Purchase', 'baru')).toBe('LP_Purchase_BARU');
  });
});
