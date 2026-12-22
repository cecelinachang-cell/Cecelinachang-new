import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';

/**
 * The rules live in the SQL, so these tests run the real queries, on an
 * in-memory SQLite with the same tables (Postgres casts dropped, times kept
 * as ISO text, which sorts the same way).
 */
const m = vi.hoisted(() => ({
  db: null as unknown as DatabaseSync,
  settings: new Map<string, string>(),
  send: vi.fn(),
  quote: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  isDbConfigured: () => true,
  getSql: () => async (s: TemplateStringsArray, ...v: (string | number)[]) =>
    m.db
      .prepare(s.join('?').replace(/::\w+/g, ''))
      .all(...v)
      .map((r) => ('slugs' in r ? { ...r, slugs: JSON.parse(String(r.slugs)) } : { ...r })),
}));
vi.mock('@/lib/members/buyers', () => ({ ensureTables: async () => {}, isBuyerListConfigured: () => true }));
vi.mock('@/lib/courses', async () => ({ getAllCourses: async () => (await import('@/app/data/courses')).courses }));
vi.mock('@/lib/ownCheckoutServer', () => ({ quoteOwnOrder: m.quote }));
vi.mock('@/lib/resend', () => ({ FROM_ADDRESS: 'a', REPLY_TO_ADDRESS: 'b', isResendConfigured: () => true, resend: { emails: { send: m.send } } }));
vi.mock('@/lib/testimoni', async (original) => ({
  ...(await original<typeof import('@/lib/testimoni')>()),
  ensureTestimoniTables: async () => {},
  getSetting: async (k: string) => m.settings.get(k) ?? null,
  setSetting: async (k: string, v: string) => void m.settings.set(k, v),
}));

import { ANNOUNCE_SETTING, sendAnnounceBatch, stopAnnounce } from './announce';
import { buildImlekEmail } from './email';
import { IMLEK_SETTING, imlekCounts, inImlekWindow, previewImlek, sendImlekBatch } from './imlek';
import { VOUCHER_SETTING, forgetMemberPrices } from './offer';
import { openToken } from './token';

const NOW = new Date('2027-01-10T08:00:00+07:00');
const daysAgo = (d: number, from = NOW) => new Date(from.getTime() - d * 86_400_000).toISOString();
const DAY = 86_400_000;

function buyer(email: string, slug = 'bakso-sapi-premium', days = 30, source: string | null = null) {
  m.db.prepare('insert into class_buyers (email, course_slug, granted_at, source) values (?, ?, ?, ?)').run(email, slug, daysAgo(days), source);
}
const mailed = () => m.send.mock.calls.map((c) => c[0].to[0]);
const run = (now = NOW) => sendImlekBatch({ now });

beforeEach(() => {
  const { DatabaseSync: Db } = process.getBuiltinModule('node:sqlite');
  m.db = new Db(':memory:');
  m.db.function('now', () => NOW.toISOString());
  m.db.aggregate('array_agg', { start: '[]', step: (all: string, v) => JSON.stringify([...JSON.parse(all), v]) });
  m.db.exec(`create table class_buyers (email text, course_slug text, granted_at text, source text, primary key (email, course_slug));
    create table announce_log (email text primary key, sent_at text, stopped_at text);
    create table imlek_log (email text primary key, sent_at text not null);`);
  vi.stubEnv('MEMBER_SESSION_SECRET', 'test-secret');
  // No waiting between emails.
  vi.stubGlobal('setTimeout', (f: () => void) => queueMicrotask(f));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  m.settings = new Map([[IMLEK_SETTING, 'on'], [VOUCHER_SETTING, 'MURIDCONTOH']]);
  m.send.mockReset().mockResolvedValue({ error: null });
  m.quote.mockReset().mockResolvedValue({ ok: true, quote: { subtotal: 812_000, discount: 81_200, total: 730_800 } });
  forgetMemberPrices();
});
afterEach(() => {
  m.db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('when it may go out', () => {
  it('only from 5 January 00:00 to 31 January 23:59 in Jakarta', () => {
    expect(inImlekWindow(new Date('2027-01-04T23:59:59+07:00'))).toBe(false);
    expect(inImlekWindow(new Date('2027-01-05T00:00:00+07:00'))).toBe(true);
    expect(inImlekWindow(new Date('2027-01-31T23:59:59+07:00'))).toBe(true);
    expect(inImlekWindow(new Date('2027-02-01T00:00:00+07:00'))).toBe(false);
  });

  it('is off by default, and stays quiet outside the dates even when on', async () => {
    buyer('a@contoh.id');
    m.settings.delete(IMLEK_SETTING);
    expect(await run()).toEqual({ on: false, sent: 0, failed: 0, skipped: 0, reason: 'off' });
    m.settings.set(IMLEK_SETTING, 'on');
    for (const day of ['2027-01-04T23:59:00+07:00', '2027-02-01T00:00:00+07:00']) {
      expect(await run(new Date(day))).toMatchObject({ on: true, sent: 0, reason: expect.stringContaining('outside') });
    }
    expect(m.send).not.toHaveBeenCalled();
  });

  it('waits until the old-buyer announcement has nobody left', async () => {
    buyer('lama@contoh.id', 'bakso-sapi-premium', 30, 'drive');
    expect(await run()).toMatchObject({ sent: 0, reason: 'announcement still has people waiting' });
    m.db.prepare('insert into announce_log (email, sent_at) values (?, ?)').run('lama@contoh.id', daysAgo(10));
    expect(await run()).toMatchObject({ sent: 1 });
  });

  it('shares 60 a day with the announcement', async () => {
    for (let i = 0; i < 70; i++) buyer(`b${i}@contoh.id`);
    for (let i = 0; i < 45; i++) m.db.prepare('insert into announce_log (email, sent_at) values (?, ?)').run(`x${i}@contoh.id`, daysAgo(0.1));
    expect(await run()).toMatchObject({ sent: 15 });
    expect(await run()).toMatchObject({ sent: 0, reason: 'daily limit reached' });
    expect(await run(new Date(NOW.getTime() + DAY))).toMatchObject({ sent: 55 });
  });

  it('leaves the announcement only what is left of the same 60', async () => {
    for (let i = 0; i < 60; i++) buyer(`d${i}@contoh.id`, 'bakso-sapi-premium', 30, 'drive');
    const log = m.db.prepare('insert into imlek_log (email, sent_at) values (?, ?)');
    for (let i = 0; i < 50; i++) log.run(`y${i}@contoh.id`, new Date().toISOString());
    m.settings.set(ANNOUNCE_SETTING, 'on');
    expect(await sendAnnounceBatch()).toMatchObject({ sent: 10, failed: 0 });
  });

  it('starts no new email once its time is up', async () => {
    buyer('a@contoh.id');
    expect(await sendImlekBatch({ now: NOW, stopAt: Date.now() - 1 })).toMatchObject({ sent: 0, reason: expect.stringContaining('out of time') });
  });
});

describe('who gets it', () => {
  it('buyers without Lapis Legit, once per address, not within a week of a new class', async () => {
    buyer('satu@contoh.id');
    buyer('dua@contoh.id');
    buyer('dua@contoh.id', 'otak-otak');
    buyer('punya-lapis@contoh.id');
    buyer('punya-lapis@contoh.id', 'lapis-legit');
    buyer('baru@contoh.id', 'bakso-sapi-premium', 60);
    buyer('baru@contoh.id', 'meat-pie', 6.9);
    buyer('seminggu@contoh.id', 'meat-pie', 7.1);
    expect(await run()).toMatchObject({ sent: 3 });
    expect(mailed().sort()).toEqual(['dua@contoh.id', 'satu@contoh.id', 'seminggu@contoh.id']);
  });

  it('nobody who asked to stop, also when they never got the announcement', async () => {
    buyer('berhenti@contoh.id');
    buyer('lama@contoh.id');
    m.db.prepare('insert into announce_log (email, sent_at) values (?, ?)').run('lama@contoh.id', daysAgo(20));
    await stopAnnounce('berhenti@contoh.id');
    await stopAnnounce('lama@contoh.id');
    expect(await run()).toMatchObject({ sent: 0, reason: 'nobody left' });
  });

  it('never twice, also when two runs overlap', async () => {
    buyer('a@contoh.id');
    buyer('b@contoh.id');
    await Promise.all([run(), run()]);
    await run(new Date(NOW.getTime() + 2 * DAY));
    expect(mailed().sort()).toEqual(['a@contoh.id', 'b@contoh.id']);
  });

  it('stops at the first failure and lets that person be tried again', async () => {
    buyer('a@contoh.id');
    buyer('b@contoh.id');
    m.send.mockResolvedValueOnce({ error: { name: 'daily_quota_exceeded', message: 'no more for a@contoh.id' } });
    const first = await run();
    expect(first).toMatchObject({ sent: 0, failed: 1 });
    expect(first.reason).toContain('daily_quota_exceeded');
    expect(JSON.stringify(first)).not.toContain('@contoh.id');
    expect(m.send).toHaveBeenCalledOnce();
    expect(await run()).toMatchObject({ sent: 2 });
  });

  it('counts without addresses', async () => {
    buyer('a@contoh.id');
    await run();
    buyer('a@contoh.id', 'lapis-legit', -1);
    buyer('c@contoh.id');
    const counts = await imlekCounts(NOW);
    expect(counts).toEqual({ on: true, inWindow: true, waiting: 1, sent: 1, bought: 1, announcementWaiting: 0 });
  });
});

describe('the member price', () => {
  it('sends nothing, and says why, without a voucher or when Lynk refuses it', async () => {
    buyer('a@contoh.id');
    m.settings.set(VOUCHER_SETTING, '');
    expect(await run()).toMatchObject({ sent: 0, reason: 'no member price (NO_VOUCHER)' });
    m.settings.set(VOUCHER_SETTING, 'MURIDCONTOH');
    m.quote.mockResolvedValue({ ok: false, code: 'VOUCHER_INVALID' });
    expect(await run()).toMatchObject({ sent: 0, reason: 'no member price (VOUCHER_INVALID)' });
    expect(await previewImlek()).toEqual({ ok: false, reason: 'no member price (VOUCHER_INVALID)' });
    m.quote.mockRejectedValue(new Error('down'));
    expect(await run()).toMatchObject({ sent: 0, reason: 'no member price (LYNK_DOWN)' });
    expect(m.send).not.toHaveBeenCalled();
    expect(m.db.prepare('select count(*) as n from imlek_log').get()).toMatchObject({ n: 0 });
  });
});

describe('the email', () => {
  it("shows Lynk's two prices, signs in for exactly the 7 days it says, and can be stopped", async () => {
    buyer('a@contoh.id');
    await run();
    const mail = m.send.mock.calls[0][0];
    expect(mail.subject).toBe('Kelas Lapis Legit 3 Generasi untuk Imlek, harga murid Rp 730.800');
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain('Rp 730.800');
      expect(body).toContain('Rp 812.000');
      expect(body).toContain('6 Februari 2027');
      expect(body).toContain('berlaku 7 hari');
      expect(body).not.toContain('MURIDCONTOH');
      expect(body).not.toMatch(/terbatas|stok|terakhir|buruan|sisa/i);
    }
    expect(mail.html).toContain('background:#1A7F37');

    const link = /https:\S+\/api\/belajar\/link\?t=([\w-]+)&ke=lapis/.exec(mail.text)?.[1];
    expect(await openToken(link, 'link', 'test-secret', Date.now() + 6.99 * DAY)).toBe('a@contoh.id');
    expect(await openToken(link, 'link', 'test-secret', Date.now() + 7.01 * DAY)).toBeNull();

    const stop = /https:\S+\/api\/belajar\/berhenti\?t=([\w-]+)/.exec(mail.text);
    expect(mail.headers['List-Unsubscribe']).toBe(`<${stop?.[0]}>`);
    expect(mail.html).toContain(stop?.[0]);
    expect(await openToken(stop?.[1], 'stop', 'test-secret')).toBe('a@contoh.id');
  });

  it('previews for a made-up buyer and sends nothing, also while off', async () => {
    m.settings.delete(IMLEK_SETTING);
    const preview = await previewImlek();
    expect(preview).toMatchObject({ ok: true, subject: expect.stringContaining('Rp 730.800') });
    expect(preview.ok && preview.text).toContain('contoh@example.com');
    expect(m.send).not.toHaveBeenCalled();
  });

  it('escapes what comes from outside', () => {
    const { html } = buildImlekEmail({
      offerLink: 'https://x/o', stopLink: 'https://x/s', classTitle: 'Kelas <b>', duration: null, normalPrice: 'Rp 2', memberPrice: 'Rp 1', email: '"<i>"@x.co',
    });
    expect(html).toContain('Kelas &lt;b&gt;');
    expect(html).not.toContain('<i>');
  });
});
