import { afterEach, describe, expect, it, vi } from 'vitest';
import { getOwnedSlugs, mockSlugs, parseAccessReply } from './access';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('parseAccessReply', () => {
  it('keeps well-formed slugs from an ok reply', () => {
    expect(parseAccessReply({ ok: true, slugs: ['bakso-sapi-premium', 'otak-otak'] })).toEqual(['bakso-sapi-premium', 'otak-otak']);
  });
  it('drops anything that is not a slug', () => {
    expect(parseAccessReply({ ok: true, slugs: ['bakso-sapi-premium', 3, '<script>', 'A B'] })).toEqual(['bakso-sapi-premium']);
  });
  it('treats an error or odd reply as unavailable', () => {
    expect(parseAccessReply({ ok: false, error: 'unauthorized' })).toBeNull();
    expect(parseAccessReply(null)).toBeNull();
    expect(parseAccessReply({ ok: true })).toBeNull();
  });
});

describe('mock access', () => {
  it('applies on a preview only', () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', 'bakso-sapi-premium, otak-otak');
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(mockSlugs()).toEqual(['bakso-sapi-premium', 'otak-otak']);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(mockSlugs()).toBeNull();
  });
});

describe('getOwnedSlugs', () => {
  it('sends the email in the POST body, not the URL', async () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', '');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('MEMBERS_ACCESS_URL', 'https://script.google.com/macros/s/x/exec');
    vi.stubEnv('MEMBERS_ACCESS_KEY', 'k');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, slugs: ['fu-kian'] })));
    vi.stubGlobal('fetch', fetchMock);
    const result = await getOwnedSlugs('body-test@gmail.com', { fresh: true });
    expect(result).toEqual({ state: 'ok', slugs: ['fu-kian'] });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('body-test');
    expect(JSON.parse(String(init.body))).toEqual({ key: 'k', email: 'body-test@gmail.com' });
  });

  it('is unavailable when the script fails or nothing is set up', async () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', '');
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('MEMBERS_ACCESS_URL', '');
    expect(await getOwnedSlugs('x@gmail.com')).toEqual({ state: 'unavailable' });
    vi.stubEnv('MEMBERS_ACCESS_URL', 'https://script.google.com/macros/s/x/exec');
    vi.stubEnv('MEMBERS_ACCESS_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await getOwnedSlugs('down-test@gmail.com', { fresh: true })).toEqual({ state: 'unavailable' });
  });
});
