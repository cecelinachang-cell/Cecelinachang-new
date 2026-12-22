import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The course loader needs Next's cache; the catalog file is the same data.
vi.mock('@/lib/courses', async () => {
  const { courses } = await import('@/app/data/courses');
  return {
    getCourseBySlug: async (slug: string) => courses.find((c: { slug: string }) => c.slug === slug) ?? null,
    getAllCourses: async () => courses,
  };
});

import { lynkApiMode } from './lynkApi';
import { resetMock } from './lynkApiMock';
import { createOwnOrder, loadCheckoutOptions, quoteOwnOrder, readOwnOrder } from './ownCheckoutServer';

const input = (over: Partial<Parameters<typeof createOwnOrder>[0]> = {}) => ({
  courseSlug: 'bakso-sapi-premium',
  name: 'Ibu Contoh',
  phone: '6281234567890',
  email: 'ibu.contoh@gmail.com',
  method: 'BC',
  attempt: 'attempt-0001',
  addons: [] as string[],
  voucher: null as string | null,
  ...over,
});

// The made-up extra on the Bakso class in the stand-in (lib/lynkApiMock.ts).
const GO_HIONG = '6a0c0de0000000000000a001-0001-00001';

beforeEach(() => {
  vi.stubEnv('LYNK_API_MOCK', '1');
  vi.stubEnv('LYNK_API_KEY', '');
  vi.stubEnv('VERCEL_ENV', 'preview');
  resetMock();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('lynkApiMode', () => {
  it('never uses the stand-in on the production deployment', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(lynkApiMode()).toBe('off');
    vi.stubEnv('LYNK_API_KEY', 'x');
    expect(lynkApiMode()).toBe('live');
  });

  it('is off without a key and without the stand-in', () => {
    vi.stubEnv('LYNK_API_MOCK', '');
    expect(lynkApiMode()).toBe('off');
  });
});

describe('loadCheckoutOptions', () => {
  it("gives Lynk's price and the methods, without the credit card", async () => {
    const res = await loadCheckoutOptions('bakso-sapi-premium');
    if (!res.ok) throw new Error(res.reason);
    expect(res.price).toBe(599000);
    expect(res.title).toMatch(/Bakso/);
    expect(res.methods[0]).toMatchObject({ code: 'BC', total: 603400 });
    expect(res.methods.some((m) => m.code === 'VC')).toBe(false);
  });

  it('sends the buyer to the Lynk page when the API is not set up', async () => {
    vi.stubEnv('LYNK_API_MOCK', '');
    const res = await loadCheckoutOptions('bakso-sapi-premium');
    expect(res).toMatchObject({ ok: false, reason: 'off' });
    if (res.ok) throw new Error('expected a fallback');
    expect(res.fallbackUrl).toMatch(/^https:\/\/lynk\.id\/cecelinachang\/yrjo962jjj6j\/checkout/);
  });

  it('knows nothing about a class that is not on Lynk', async () => {
    expect(await loadCheckoutOptions('kelas-baru')).toEqual({ ok: false, reason: 'unknown_class', fallbackUrl: null });
  });
});

describe('createOwnOrder', () => {
  it('bank transfer: a virtual account number and the total with the fee', async () => {
    const res = await createOwnOrder(input());
    if (!res.ok) throw new Error(res.code);
    expect(res.order).toMatchObject({ status: 'PENDING', methodCode: 'BC', methodLabel: 'BCA', flow: 'va_number', total: 603400 });
    expect(res.order.vaNumber).toMatch(/^\d{10,}$/);
    expect(res.order.qrPng).toBeUndefined();
    expect(res.order.expiresAt).toBeTruthy();
  });

  it('QRIS: the code comes back as a picture', async () => {
    const res = await createOwnOrder(input({ method: 'SQ', attempt: 'attempt-qris' }));
    if (!res.ok) throw new Error(res.code);
    expect(res.order.flow).toBe('qr');
    expect(res.order.qrPng).toMatch(/^data:image\/png;base64,/);
    expect(res.order.total).toBe(603193);
  });

  it('e-wallet: a payment page to open', async () => {
    const res = await createOwnOrder(input({ method: 'DA', attempt: 'attempt-dana' }));
    if (!res.ok) throw new Error(res.code);
    expect(res.order).toMatchObject({ flow: 'redirect', methodLabel: 'DANA' });
    expect(res.order.paymentUrl).toMatch(/^https:\/\//);
  });

  it('the same attempt never makes a second order', async () => {
    const first = await createOwnOrder(input());
    const again = await createOwnOrder(input());
    if (!first.ok || !again.ok) throw new Error('expected two answers');
    expect(again.order.orderId).toBe(first.order.orderId);
    const other = await createOwnOrder(input({ attempt: 'attempt-0002' }));
    if (!other.ok) throw new Error(other.code);
    expect(other.order.orderId).not.toBe(first.order.orderId);
  });

  it('says which classes were bought as add-ons, so the payment can open them', async () => {
    const res = await createOwnOrder(input({ addons: [GO_HIONG], attempt: 'attempt-addon' }));
    if (!res.ok) throw new Error(res.code);
    expect(res.addonSlugs).toEqual(['go-hiong-roll']);
    const plain = await createOwnOrder(input());
    expect(plain.ok && plain.addonSlugs).toEqual([]);
  });

  it('refuses the credit card and any method Lynk does not list, with the Lynk page as the way out', async () => {
    for (const method of ['VC', 'ZZ']) {
      const res = await createOwnOrder(input({ method, attempt: `attempt-${method}` }));
      expect(res).toMatchObject({ ok: false, code: 'PAYMENT_METHOD_UNAVAILABLE' });
      if (res.ok) throw new Error('expected a refusal');
      expect(res.fallbackUrl).toMatch(/lynk\.id/);
    }
  });

  it('carries no buyer details back to the browser', async () => {
    const res = await createOwnOrder(input());
    if (!res.ok) throw new Error(res.code);
    const text = JSON.stringify(res.order);
    expect(text).not.toContain('ibu.contoh');
    expect(text).not.toContain('6281234567890');
    expect(text).not.toContain('Ibu Contoh');
  });
});

describe('readOwnOrder', () => {
  it('shows the instructions again while unpaid, then PAID with the access page', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-06T06:00:00Z') });
    const made = await createOwnOrder(input());
    if (!made.ok) throw new Error(made.code);

    const pending = await readOwnOrder(made.order.orderId);
    if (!pending.ok) throw new Error(pending.code);
    expect(pending.order).toMatchObject({ status: 'PENDING', flow: 'va_number', methodLabel: 'BCA', total: 603400 });
    expect(pending.order.vaNumber).toBe(made.order.vaNumber);

    vi.setSystemTime(new Date('2026-12-06T06:00:30Z'));
    const paid = await readOwnOrder(made.order.orderId);
    if (!paid.ok) throw new Error(paid.code);
    expect(paid.order.status).toBe('PAID');
    expect(paid.order.vaNumber).toBeUndefined();
    expect(paid.order.purchaseUrl).toMatch(/^https:\/\//);
  });

  it('reports an order that ran out of time', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-06T06:00:00Z') });
    const made = await createOwnOrder(input({ name: 'Ibu Kedaluwarsa', attempt: 'attempt-late' }));
    if (!made.ok) throw new Error(made.code);
    vi.setSystemTime(new Date('2026-12-06T06:00:25Z'));
    const late = await readOwnOrder(made.order.orderId);
    if (!late.ok) throw new Error(late.code);
    expect(late.order.status).toBe('EXPIRED');
    expect(late.order.vaNumber).toBeUndefined();
  });

  it('answers not-found for an id Lynk does not know', async () => {
    expect(await readOwnOrder('0123456789abcdef0123456789abcdef')).toEqual({ ok: false, code: 'ORDER_NOT_FOUND' });
  });
});

describe('extras and vouchers', () => {
  it("offers the class's Lynk add-ons, with the site's own price and words when it is another class", async () => {
    const res = await loadCheckoutOptions('bakso-sapi-premium');
    if (!res.ok) throw new Error(res.reason);
    expect(res.addons).toEqual([
      expect.objectContaining({ id: GO_HIONG, name: 'Kelas Go Hiong Roll', price: 199000, normalPrice: 299000 }),
    ]);
    expect(res.addons[0].pitch).toMatch(/Go Hiong/);
    expect(res.addons[0].imageUrl).toMatch(/^\/images\//);

    const plain = await loadCheckoutOptions('fu-kian');
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.addons).toEqual([]);
  });

  it('prices a ticked extra, with each fee worked out on the new amount', async () => {
    const res = await quoteOwnOrder({ courseSlug: 'bakso-sapi-premium', addons: [GO_HIONG], voucher: null });
    if (!res.ok) throw new Error(res.code);
    expect(res.quote).toMatchObject({ subtotal: 798000, discount: 0, total: 798000, voucher: null });
    expect(res.quote.methods.find((m) => m.code === 'BC')?.total).toBe(802400);
    expect(res.quote.methods.find((m) => m.code === 'SQ')?.total).toBe(798000 + Math.round(798000 * 0.007));
  });

  it("checks a voucher with Lynk and shows what it takes off", async () => {
    const res = await quoteOwnOrder({ courseSlug: 'bakso-sapi-premium', addons: [], voucher: 'CONTOH' });
    if (!res.ok) throw new Error(res.code);
    expect(res.quote).toMatchObject({ subtotal: 599000, discount: 50000, total: 549000, voucher: 'CONTOH' });
    expect(res.quote.methods.find((m) => m.code === 'BC')?.total).toBe(553400);
  });

  it('refuses a wrong code and an extra the class does not have', async () => {
    expect(await quoteOwnOrder({ courseSlug: 'bakso-sapi-premium', addons: [], voucher: 'SALAH' })).toMatchObject({ ok: false, code: 'VOUCHER_INVALID' });
    expect(await quoteOwnOrder({ courseSlug: 'fu-kian', addons: [GO_HIONG], voucher: null })).toMatchObject({ ok: false, code: 'ADDON_INVALID' });
  });

  it('a plain basket needs no call to Lynk beyond the page options', async () => {
    const res = await quoteOwnOrder({ courseSlug: 'bakso-sapi-premium', addons: [], voucher: null });
    if (!res.ok) throw new Error(res.code);
    expect(res.quote).toMatchObject({ subtotal: 599000, discount: 0, total: 599000 });
  });

  it('the order carries the extra and the voucher, and Lynk bills the same total the page showed', async () => {
    const res = await createOwnOrder(input({ addons: [GO_HIONG], voucher: 'CONTOH', attempt: 'attempt-extras' }));
    if (!res.ok) throw new Error(res.code);
    expect(res.order.total).toBe(798000 - 50000 + 4400);
    const refused = await createOwnOrder(input({ addons: ['not-on-this-class'], attempt: 'attempt-bad-addon' }));
    expect(refused).toMatchObject({ ok: false, code: 'ADDON_INVALID' });
  });
});
