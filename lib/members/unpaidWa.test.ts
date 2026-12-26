import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const m = vi.hoisted(() => ({
  sql: vi.fn(),
  confirm: vi.fn(),
  read: vi.fn(),
  ready: vi.fn(),
  emails: vi.fn(),
  setting: { value: null as string | null },
  rows: [] as Record<string, unknown>[],
  claimed: [] as string[],
  tried: [] as string[],
}));

vi.mock('@/lib/db', () => ({ isDbConfigured: () => true, getSql: () => m.sql }));
vi.mock('@/lib/members/buyers', () => ({ ensureTables: async () => {}, isBuyerListConfigured: () => true, confirmOrder: m.confirm }));
vi.mock('@/lib/members/welcome', () => ({ sendReadyEmail: m.ready }));
vi.mock('@/lib/members/unpaid', async () => ({
  ensureReminderTable: async () => {},
  isDaytime: (d: Date) => (d.getUTCHours() + 7) % 24 >= 8 && (d.getUTCHours() + 7) % 24 < 21,
  runUnpaidReminders: m.emails,
}));
vi.mock('@/lib/ownCheckoutServer', () => ({ readOwnOrder: m.read }));
vi.mock('@/lib/courses', () => ({ getCourseBySlug: async () => ({ title: 'Bakso Sapi Premium' }) }));
vi.mock('@/lib/testimoni', () => ({
  getSetting: async () => m.setting.value,
  setSetting: async (_k: string, v: string) => {
    m.setting.value = v;
  },
}));

import { releaseWaReminder, startWa, stopWa, takeWaReminders } from './unpaidWa';
import { POST } from '@/app/api/belajar/pengingat-wa/route';
import { GET as openOrder } from '@/app/pesanan/[order]/route';

const NOON = new Date('2026-12-28T12:00:00+07:00');
const ORDER = 'a'.repeat(32);
const KEY = 'k'.repeat(32);

beforeEach(() => {
  vi.stubEnv('WA_REMINDER_KEY', KEY);
  m.setting.value = '2026-12-27T00:00:00.000Z';
  m.rows = [{ order_id: ORDER, phone: '6281200000000', email: 'ibu@contoh.id', course_slug: 'bakso-sapi-premium' }];
  m.claimed = [];
  m.tried = [];
  for (const f of [m.sql, m.confirm, m.read, m.ready, m.emails]) f.mockReset();
  m.emails.mockResolvedValue({});
  m.confirm.mockResolvedValue(null);
  m.read.mockResolvedValue({ ok: true, order: { status: 'PENDING' } });
  m.sql.mockImplementation((s: TemplateStringsArray, ...v: unknown[]) => {
    const q = s.join('?').trim();
    if (q.startsWith('select distinct on')) return Promise.resolve(m.rows.filter((r) => !m.tried.includes(String(r.order_id))));
    if (q.startsWith('insert into pay_reminders')) {
      if (m.claimed.includes(String(v[0]))) return Promise.resolve([]);
      m.claimed.push(String(v[0]));
      return Promise.resolve([{ order_id: v[0] }]);
    }
    if (q.startsWith('update own_orders set wa_tried_at = now()')) m.tried.push(String(v[0]));
    if (q.startsWith('update own_orders set wa_tried_at = null')) m.tried = m.tried.filter((o) => o !== v[0]);
    if (q.startsWith('delete from pay_reminders')) {
      const had = m.claimed.includes(String(v[0]));
      m.claimed = m.claimed.filter((o) => o !== v[0]);
      return Promise.resolve(had ? [{ order_id: v[0] }] : []);
    }
    if (q.startsWith('select course_slug')) return Promise.resolve(v[0] === ORDER ? [{ course_slug: 'bakso-sapi-premium' }] : []);
    if (q.startsWith('select count(*)')) return Promise.resolve([{ sent: 0, bought: 0 }]);
    return Promise.resolve([]);
  });
});

describe('takeWaReminders', () => {
  it('hands an order out once, without the email address', async () => {
    expect(await takeWaReminders(NOON)).toEqual({ on: true, items: [{ orderId: ORDER, phone: '6281200000000', classTitle: 'Kelas Bakso Sapi Premium' }] });
    expect((await takeWaReminders(NOON)).items).toEqual([]);
  });
  it('gives the class, not a reminder, to someone who paid', async () => {
    m.confirm.mockResolvedValue({ email: 'ibu@contoh.id' });
    expect((await takeWaReminders(NOON)).items).toEqual([]);
    expect(m.ready).toHaveBeenCalledOnce();
    expect(m.claimed).toEqual([]);
  });
  it('stays quiet when Lynk does not answer, at night, and while off', async () => {
    m.read.mockResolvedValueOnce({ ok: false });
    expect((await takeWaReminders(NOON)).items).toEqual([]);
    expect((await takeWaReminders(new Date('2026-12-28T22:00:00+07:00'))).items).toEqual([]);
    await stopWa();
    expect(await takeWaReminders(NOON)).toEqual({ on: false, items: [] });
    await startWa();
    expect((await takeWaReminders(NOON)).on).toBe(true);
  });
  it('a failed email run does not stop it', async () => {
    m.emails.mockRejectedValue(new Error('x'));
    expect((await takeWaReminders(NOON)).items).toHaveLength(1);
  });
});

describe('releaseWaReminder', () => {
  it('"later" offers the order again, "failed" does not', async () => {
    await takeWaReminders(NOON);
    expect(await releaseWaReminder(ORDER, 'later')).toBe(true);
    expect((await takeWaReminders(NOON)).items).toHaveLength(1);
    expect(await releaseWaReminder(ORDER, 'failed')).toBe(true);
    expect((await takeWaReminders(NOON)).items).toHaveLength(0);
    expect(await releaseWaReminder(ORDER, 'failed')).toBe(false);
    expect(await releaseWaReminder('x; drop', 'failed')).toBe(false);
  });
});

describe('POST /api/belajar/pengingat-wa', () => {
  const ask = (body: object, key = KEY) =>
    POST(new NextRequest('https://www.cecelinachang.com/api/belajar/pengingat-wa', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }));
  it('needs its own key, and is closed when none is set', async () => {
    expect((await ask({ action: 'due' }, 'z'.repeat(32))).status).toBe(401);
    vi.stubEnv('WA_REMINDER_KEY', '');
    expect((await ask({ action: 'due' })).status).toBe(401);
    expect(m.sql).not.toHaveBeenCalled();
  });
  it('refuses unknown actions', async () => {
    expect((await ask({ action: 'send' })).status).toBe(400);
    expect((await ask({ action: 'status' })).status).toBe(200);
  });
});

describe('GET /pesanan/<order>', () => {
  const open = (order: string) => openOrder(new NextRequest(`https://www.cecelinachang.com/pesanan/${order}`), { params: Promise.resolve({ order }) });
  it('opens the payment screen with the order in a cookie, not in the address', async () => {
    const res = await open(ORDER);
    expect(res.headers.get('location')).toBe('https://www.cecelinachang.com/daftar/bakso-sapi-premium?utm_source=whatsapp&utm_medium=pengingat&utm_content=ke-2');
    expect(res.headers.get('set-cookie')).toContain(`oc_lanjut=${ORDER}`);
  });
  it('sends an unknown order to the home page', async () => {
    expect((await open('b'.repeat(32))).headers.get('location')).toBe('https://www.cecelinachang.com/');
    expect((await open('../admin')).headers.get('location')).toBe('https://www.cecelinachang.com/');
  });
});
