import { describe, expect, it } from 'vitest';
import { LINK_MS, SESSION_MS, isEmailAddress, openToken, sealToken } from './token';

const SECRET = 'test-secret-for-kelas-saya';

describe('member tokens', () => {
  it('round-trips the email, lower-cased', async () => {
    const t = await sealToken('  Ibu.Ani@Gmail.com ', 'session', SECRET);
    expect(await openToken(t, 'session', SECRET)).toBe('ibu.ani@gmail.com');
  });

  it('never shows the email in the token', async () => {
    const t = await sealToken('ibu.ani@gmail.com', 'link', SECRET);
    expect(t).not.toContain('ibu');
    expect(atob(t.replace(/-/g, '+').replace(/_/g, '/'))).not.toContain('ibu.ani');
  });

  it('refuses a token made for the other purpose', async () => {
    const link = await sealToken('a@gmail.com', 'link', SECRET);
    expect(await openToken(link, 'session', SECRET)).toBeNull();
  });

  it('refuses a token after it expires', async () => {
    const now = Date.now();
    const link = await sealToken('a@gmail.com', 'link', SECRET, now);
    expect(await openToken(link, 'link', SECRET, now + LINK_MS - 1)).toBe('a@gmail.com');
    expect(await openToken(link, 'link', SECRET, now + LINK_MS + 1)).toBeNull();
    const session = await sealToken('a@gmail.com', 'session', SECRET, now);
    expect(await openToken(session, 'session', SECRET, now + SESSION_MS + 1)).toBeNull();
  });

  it('refuses a token made with another secret, or tampered with', async () => {
    const t = await sealToken('a@gmail.com', 'session', SECRET);
    expect(await openToken(t, 'session', 'other-secret')).toBeNull();
    const flipped = t.slice(0, -2) + (t.endsWith('AA') ? 'BB' : 'AA');
    expect(await openToken(flipped, 'session', SECRET)).toBeNull();
    expect(await openToken('not a token!', 'session', SECRET)).toBeNull();
    expect(await openToken(t, 'session', undefined)).toBeNull();
  });

  it('accepts ordinary email addresses only', () => {
    expect(isEmailAddress('namakamu@gmail.com')).toBe(true);
    expect(isEmailAddress('guru@yahoo.co.id')).toBe(true);
    expect(isEmailAddress('namakamu@gmail')).toBe(false);
    expect(isEmailAddress('nama kamu@gmail.com')).toBe(false);
    expect(isEmailAddress('')).toBe(false);
  });
});

describe('order pass', () => {
  it('opens to the Gmail and order it was made for, and never as a session', async () => {
    const { sealOrderPass, openOrderPass, openToken } = await import('./token');
    const pass = await sealOrderPass('Ibu.Contoh@gmail.com', 'abc123', 'secret-1');
    expect(await openOrderPass(pass, 'secret-1')).toEqual({ email: 'ibu.contoh@gmail.com', orderId: 'abc123' });
    expect(await openOrderPass(pass, 'other-secret')).toBeNull();
    expect(await openToken(pass, 'session', 'secret-1')).toBeNull();
    expect(await openOrderPass(pass, 'secret-1', Date.now() + 4 * 24 * 60 * 60 * 1000)).toBeNull();
  });
});
