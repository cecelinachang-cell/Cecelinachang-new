import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const m = vi.hoisted(() => ({ set: vi.fn(), run: vi.fn(), preview: vi.fn(), counts: vi.fn() }));
vi.mock('@/lib/members/buyers', () => ({ isBuyerListConfigured: () => true }));
vi.mock('@/lib/testimoni', () => ({ setSetting: m.set }));
vi.mock('@/lib/members/imlek', () => ({ IMLEK_SETTING: 'imlek_2027', sendImlekBatch: m.run, previewImlek: m.preview, imlekCounts: m.counts }));

import { POST } from './route';

const KEY = 'k'.repeat(32);
const call = (action: unknown, auth: string | null = `Bearer ${KEY}`) =>
  POST(new NextRequest('https://x.test/api/belajar/imlek', { method: 'POST', body: JSON.stringify({ action }), headers: auth ? { authorization: auth } : {} }));

beforeEach(() => {
  vi.stubEnv('MEMBERS_GRANT_KEY', KEY);
  for (const f of Object.values(m)) f.mockReset();
  m.counts.mockResolvedValue({ on: false, waiting: 3 });
  m.run.mockResolvedValue({ on: false, sent: 0, reason: 'off' });
  m.preview.mockResolvedValue({ ok: true, subject: 's', text: 't', html: 'h' });
});

describe('the Imlek switch', () => {
  it('answers only the right key, and nothing at all when no key is set', async () => {
    for (const auth of [null, 'Bearer salah', KEY]) expect((await call('start', auth)).status).toBe(401);
    vi.stubEnv('MEMBERS_GRANT_KEY', '');
    expect((await call('start', 'Bearer ')).status).toBe(401);
    for (const f of Object.values(m)) expect(f).not.toHaveBeenCalled();
  });

  it('start and stop only flip the switch', async () => {
    expect((await call('start')).status).toBe(200);
    expect(m.set).toHaveBeenLastCalledWith('imlek_2027', 'on');
    await call('stop');
    expect(m.set).toHaveBeenLastCalledWith('imlek_2027', 'off');
    expect(m.run).not.toHaveBeenCalled();
  });

  it('status and preview change and send nothing; run sends one batch', async () => {
    expect(await (await call('status')).json()).toEqual({ ok: true, on: false, waiting: 3 });
    expect(await (await call('preview')).json()).toEqual({ ok: true, subject: 's', text: 't', html: 'h' });
    m.preview.mockResolvedValue({ ok: false, reason: 'no member price (NO_VOUCHER)' });
    expect((await call('preview')).status).toBe(503);
    expect(m.run).not.toHaveBeenCalled();
    expect(await (await call('run')).json()).toMatchObject({ run: { reason: 'off' } });
    expect(m.run).toHaveBeenCalledOnce();
    expect(m.set).not.toHaveBeenCalled();
  });

  it('refuses anything else', async () => {
    expect((await call('test')).status).toBe(400);
    expect((await call(undefined)).status).toBe(400);
  });
});
