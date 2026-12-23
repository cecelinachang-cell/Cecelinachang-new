import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/courses', async () => {
  const { courses } = await import('@/app/data/courses');
  return { getCourseBySlug: async (slug: string) => courses.find((c: { slug: string }) => c.slug === slug) ?? null, getAllCourses: async () => courses };
});

const db = { configured: true, voucher: 'MURIDCONTOH' as string | null, broken: false };
vi.mock('@/lib/db', () => ({ isDbConfigured: () => db.configured }));
vi.mock('@/lib/testimoni', () => ({
  getSetting: async () => {
    if (db.broken) throw new Error('database asleep');
    return db.voucher;
  },
}));

type Answer = { ok: true; quote: { subtotal: number; discount: number; total: number } } | { ok: false; code: string };
const quote = vi.fn<(input: { courseSlug: string; voucher: string | null }) => Promise<Answer>>();
vi.mock('@/lib/ownCheckoutServer', () => ({ quoteOwnOrder: (input: { courseSlug: string; voucher: string | null }) => quote(input) }));

const { WAIT_MS, forgetMemberPrices, memberPriceList, memberPrices, memberVoucher, voucherReport } = await import('./offer');

const accepted = (subtotal: number, discount: number): Answer => ({ ok: true, quote: { subtotal, discount, total: subtotal - discount } });

beforeEach(() => {
  forgetMemberPrices();
  quote.mockReset();
  Object.assign(db, { configured: true, voucher: 'MURIDCONTOH', broken: false });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('memberPrices', () => {
  it("shows Lynk's own two prices and applies the voucher on the order page", async () => {
    quote.mockResolvedValue(accepted(499000, 50000));
    const { 'otak-otak': p } = await memberPrices(['otak-otak'], 'daftar');
    expect(p).toMatchObject({ normal: 499000, price: 449000 });
    const url = new URL(p.href, 'https://x');
    expect(url.pathname).toBe('/daftar/otak-otak');
    expect(url.searchParams.get('voucher')).toBe('MURIDCONTOH');
  });

  it('leaves out a class whose voucher is refused, worth nothing, or that cannot be ordered here', async () => {
    quote.mockImplementation(async ({ courseSlug }) => {
      if (courseSlug === 'otak-otak') return { ok: false, code: 'VOUCHER_INVALID' };
      if (courseSlug === 'fu-kian') return { ok: false, code: 'NOT_ORDERABLE' };
      if (courseSlug === 'meat-pie') return accepted(399000, 0);
      return accepted(299000, 30000);
    });
    expect(Object.keys(await memberPrices(['otak-otak', 'fu-kian', 'meat-pie', 'go-hiong-roll'], 'daftar'))).toEqual(['go-hiong-roll']);
  });

  it('does not keep the buyer waiting for a slow Lynk, and uses its late answer on the next visit', async () => {
    vi.useFakeTimers();
    quote.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(accepted(499000, 50000)), WAIT_MS + 1000)));
    const first = memberPrices(['otak-otak'], 'daftar');
    await vi.advanceTimersByTimeAsync(WAIT_MS + 1);
    expect(await first).toEqual({});
    await vi.advanceTimersByTimeAsync(1000);
    expect((await memberPrices(['otak-otak'], 'daftar'))['otak-otak'].price).toBe(449000);
    expect(quote).toHaveBeenCalledTimes(1);
  });

  it('asks Lynk again after ten minutes, and after one minute when Lynk was down', async () => {
    vi.useFakeTimers();
    quote.mockResolvedValueOnce({ ok: false, code: 'LYNK_DOWN' }).mockResolvedValue(accepted(499000, 50000));
    expect(await memberPrices(['otak-otak'], 'daftar')).toEqual({});
    vi.advanceTimersByTime(61_000);
    expect(await memberPrices(['otak-otak'], 'daftar')).toHaveProperty('otak-otak');
    vi.advanceTimersByTime(9 * 60_000);
    await memberPrices(['otak-otak'], 'daftar');
    expect(quote).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2 * 60_000);
    await memberPrices(['otak-otak'], 'daftar');
    expect(quote).toHaveBeenCalledTimes(3);
  });

  it('never throws: an error or a sleeping database means the normal price', async () => {
    quote.mockRejectedValue(new Error('boom'));
    expect(await memberPrices(['otak-otak'], 'daftar')).toEqual({});
    db.broken = true;
    expect(await memberPrices(['meat-pie'], 'daftar')).toEqual({});
  });

  it('asks Lynk nothing while no voucher is set', async () => {
    db.voucher = '';
    expect(await memberPrices(['otak-otak'], 'daftar')).toEqual({});
    expect(quote).not.toHaveBeenCalled();
  });
});

describe('memberVoucher', () => {
  it('takes the preview variable only without a database and never on the live site', async () => {
    vi.stubEnv('MEMBER_VOUCHER_PREVIEW', 'contoh');
    expect(await memberVoucher()).toBe('MURIDCONTOH');
    db.configured = false;
    expect(await memberVoucher()).toBe('CONTOH');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(await memberVoucher()).toBeNull();
  });
});

describe('memberPriceList', () => {
  it('lists only the classes with a lower price', async () => {
    quote.mockImplementation(async ({ courseSlug }) => (courseSlug === 'otak-otak' ? { ok: false, code: 'VOUCHER_INVALID' } : accepted(799000, 79900)));
    expect(await memberPriceList(['otak-otak', 'lapis-legit'])).toEqual({ 'lapis-legit': { normal: 799000, price: 719100 } });
  });

  it('is empty without a voucher, and never asks Lynk', async () => {
    db.voucher = null;
    expect(await memberPriceList(['lapis-legit'])).toEqual({});
    expect(quote).not.toHaveBeenCalled();
  });

  it('stops waiting for a Lynk that never answers and keeps what it has', async () => {
    vi.useFakeTimers();
    quote.mockImplementation(({ courseSlug }) => (courseSlug === 'lapis-legit' ? Promise.resolve(accepted(799000, 79900)) : new Promise(() => {})));
    const list = memberPriceList(['lapis-legit', 'otak-otak', 'fu-kian'], 5000);
    await vi.advanceTimersByTimeAsync(5001);
    expect(Object.keys(await list)).toEqual(['lapis-legit']);
    expect(quote).toHaveBeenCalledTimes(2);
  });
});

describe('voucherReport', () => {
  it('says for every class whether Lynk takes the voucher', async () => {
    quote.mockImplementation(async ({ courseSlug }) => (courseSlug === 'otak-otak' ? accepted(499000, 50000) : { ok: false, code: 'NOT_ORDERABLE' }));
    const report = await voucherReport('MURIDCONTOH');
    expect(report).toHaveLength(8);
    expect(report.find((r) => r.slug === 'otak-otak')).toEqual({ slug: 'otak-otak', accepted: true, normal: 499000, price: 449000 });
    expect(report.filter((r) => !r.accepted).every((r) => r.code === 'NOT_ORDERABLE')).toBe(true);
  });
});
