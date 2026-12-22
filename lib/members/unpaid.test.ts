import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  sql: vi.fn(),
  confirm: vi.fn(),
  read: vi.fn(),
  send: vi.fn(),
  ready: vi.fn(),
  setting: { value: null as string | null },
  rows: [] as Record<string, unknown>[],
  reminders: [] as string[],
  claimed: true,
}));

vi.mock('@/lib/db', () => ({ isDbConfigured: () => true, getSql: () => m.sql }));
vi.mock('@/lib/members/buyers', () => ({ ensureTables: async () => {}, isBuyerListConfigured: () => true, confirmOrder: m.confirm }));
vi.mock('@/lib/members/welcome', () => ({ sendReadyEmail: m.ready }));
vi.mock('@/lib/ownCheckoutServer', () => ({ loadCheckoutOptions: async () => ({ ok: true }), readOwnOrder: m.read }));
vi.mock('@/lib/courses', () => ({ getCourseBySlug: async () => ({ title: 'Kelas Bakso Sapi Premium', price: 'Rp 599.000' }) }));
vi.mock('@/lib/resend', () => ({ FROM_ADDRESS: 'a', REPLY_TO_ADDRESS: 'b', isResendConfigured: () => true, resend: { emails: { send: m.send } } }));
vi.mock('@/lib/testimoni', () => ({
  ensureTestimoniTables: async () => {},
  getSetting: async () => m.setting.value,
  setSetting: async (_k: string, v: string) => {
    m.setting.value = v;
  },
}));

import { dueStep, isDaytime, runUnpaidReminders, startUnpaid, stopUnpaid } from './unpaid';
import { buildUnpaidEmail } from './unpaidEmail';

const NOON = new Date('2026-12-23T12:00:00+07:00');
const ago = (h: number, from = NOON) => new Date(from.getTime() - h * 3600_000);
const ORDER = 'a'.repeat(32);
const pending = {
  ok: true,
  order: {
    orderId: ORDER,
    status: 'PENDING',
    methodLabel: 'BCA',
    vaNumber: '8808123456789012',
    total: 603400,
    expiresAt: '2026-12-24T09:10:00+07:00',
  },
};

beforeEach(() => {
  vi.stubEnv('MEMBER_SESSION_SECRET', 'test-secret');
  m.setting.value = '2026-12-22T00:00:00.000Z';
  m.rows = [{ order_id: ORDER, email: 'ibu@contoh.id', course_slug: 'bakso-sapi-premium', created_at: ago(2), sent: 0, last_sent: null }];
  m.reminders = [];
  m.claimed = true;
  for (const f of [m.confirm, m.read, m.send, m.ready, m.sql]) f.mockReset();
  m.confirm.mockResolvedValue(null);
  m.read.mockResolvedValue(pending);
  m.send.mockResolvedValue({ error: null });
  m.sql.mockImplementation((s: TemplateStringsArray, ...v: unknown[]) => {
    const q = s.join('?').trim();
    if (q.startsWith('insert into site_settings')) return Promise.resolve(m.claimed ? [{ key: 'x' }] : []);
    if (q.startsWith('select * from (')) return Promise.resolve(m.rows);
    if (q.startsWith('insert into pay_reminders')) {
      const k = `${v[0]}/${v[1]}`;
      if (m.reminders.includes(k)) return Promise.resolve([]);
      m.reminders.push(k);
      return Promise.resolve([{ order_id: v[0] }]);
    }
    if (q.startsWith('delete from pay_reminders')) m.reminders = m.reminders.filter((k) => k !== `${v[0]}/${v[1]}`);
    return Promise.resolve([]);
  });
});

describe('when a reminder is due', () => {
  it('waits an hour, then a day, then stops', () => {
    expect(dueStep(ago(0.5), 0, null, NOON)).toBeNull();
    expect(dueStep(ago(1), 0, null, NOON)).toBe(1);
    expect(dueStep(ago(10), 1, ago(9), NOON)).toBeNull();
    expect(dueStep(ago(24), 1, ago(23), NOON)).toBe(2);
    expect(dueStep(ago(24), 1, ago(4), NOON)).toBeNull();
    expect(dueStep(ago(48), 2, ago(24), NOON)).toBeNull();
  });
  it('never at night in Jakarta', () => {
    expect(isDaytime(new Date('2026-12-23T07:59:00+07:00'))).toBe(false);
    expect(isDaytime(new Date('2026-12-23T08:00:00+07:00'))).toBe(true);
    expect(isDaytime(new Date('2026-12-23T20:59:00+07:00'))).toBe(true);
    expect(isDaytime(new Date('2026-12-23T21:00:00+07:00'))).toBe(false);
  });
});

describe('runUnpaidReminders', () => {
  it('sends the payment code once', async () => {
    expect(await runUnpaidReminders(NOON)).toMatchObject({ on: true, sent: 1, failed: 0 });
    const mail = m.send.mock.calls[0][0];
    expect(mail.to).toEqual(['ibu@contoh.id']);
    expect(mail.text).toContain('8808 1234 5678 9012');
    expect(mail.text).toMatch(/Rp\s603\.400/);
    expect(mail.text).toContain(`/api/checkout/lanjut?kelas=bakso-sapi-premium&pesanan=${ORDER}`);
    expect(await runUnpaidReminders(NOON)).toMatchObject({ sent: 0 });
  });
  it('gives the class, not a reminder, to someone who paid', async () => {
    m.confirm.mockResolvedValue({ email: 'ibu@contoh.id', courseSlug: 'bakso-sapi-premium', isNew: true });
    expect(await runUnpaidReminders(NOON)).toMatchObject({ sent: 0, paid: 1 });
    expect(m.send).not.toHaveBeenCalled();
    expect(m.ready).toHaveBeenCalledOnce();
  });
  it('stays quiet when Lynk does not answer', async () => {
    m.read.mockResolvedValue({ ok: false, code: 'NETWORK_ERROR' });
    expect(await runUnpaidReminders(NOON)).toMatchObject({ sent: 0 });
    expect(m.reminders).toEqual([]);
  });
  it('offers a new code when the old one ran out', async () => {
    m.read.mockResolvedValue({ ok: true, order: { ...pending.order, status: 'EXPIRED', vaNumber: undefined, expiresAt: null } });
    await runUnpaidReminders(NOON);
    const mail = m.send.mock.calls[0][0];
    expect(mail.text).toContain('Buat Kode Bayar Baru');
    expect(mail.text).toContain('/daftar/bakso-sapi-premium?');
    expect(mail.text).not.toContain('pesanan=');
  });
  it('tries again later when the email could not be sent', async () => {
    m.send.mockResolvedValueOnce({ error: { name: 'rate_limit_exceeded', message: 'x' } });
    expect(await runUnpaidReminders(NOON)).toMatchObject({ sent: 0, failed: 1 });
    expect(m.reminders).toEqual([]);
  });
  it('does nothing while off, at night, or while another run is going', async () => {
    await stopUnpaid();
    expect(await runUnpaidReminders(NOON)).toMatchObject({ on: false, sent: 0 });
    await startUnpaid();
    expect(await runUnpaidReminders(new Date('2026-12-23T23:00:00+07:00'))).toMatchObject({ on: true, sent: 0 });
    m.claimed = false;
    expect(await runUnpaidReminders(NOON)).toMatchObject({ on: true, sent: 0 });
    expect(m.send).not.toHaveBeenCalled();
  });
  it('starting twice keeps the first moment', async () => {
    await startUnpaid();
    expect(m.setting.value).toBe('2026-12-22T00:00:00.000Z');
  });
});

describe('the email', () => {
  it('says the second one is the last, and never promises a discount', () => {
    const base = { classTitle: 'Kelas Bakso', price: 'Rp 599.000', pay: null, payLink: 'https://x/daftar', stopLink: 'https://x/stop' };
    const two = buildUnpaidEmail({ ...base, step: 2 });
    expect(two.text).toContain('email terakhir');
    expect(buildUnpaidEmail({ ...base, step: 1 }).text).not.toContain('email terakhir');
    expect(two.html).toContain('https://x/stop');
    expect(two.text).not.toMatch(/diskon|promo|hemat/i);
  });
});
