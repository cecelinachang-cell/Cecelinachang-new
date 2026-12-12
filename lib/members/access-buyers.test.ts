import { afterEach, describe, expect, it, vi } from 'vitest';

const state = { owned: ['bakso-sapi-premium'], fail: false, checked: [] as string[] };
vi.mock('@/lib/members/buyers', () => ({
  isBuyerListConfigured: () => true,
  checkOpenOrdersFor: async (email: string) => {
    if (state.fail) throw new Error('database asleep');
    state.checked.push(email);
    return [];
  },
  ownedFromBuyerList: async () => state.owned,
}));

const { getOwnedSlugs, isAccessConfigured } = await import('./access');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  state.fail = false;
  state.checked = [];
});

describe('getOwnedSlugs with the buyer list', () => {
  it('needs no Apps Script: the buyer list alone is enough', async () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', '');
    vi.stubEnv('MEMBERS_ACCESS_URL', '');
    expect(isAccessConfigured()).toBe(true);
    expect(await getOwnedSlugs('ibu@yahoo.com')).toEqual({ state: 'ok', slugs: ['bakso-sapi-premium'] });
    expect(state.checked).toEqual(['ibu@yahoo.com']);
  });

  it('adds classes from Drive when the Apps Script is set up, without repeats', async () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', '');
    vi.stubEnv('MEMBERS_ACCESS_URL', 'https://script.google.com/macros/s/x/exec');
    vi.stubEnv('MEMBERS_ACCESS_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, slugs: ['bakso-sapi-premium', 'fu-kian'] }))));
    const result = await getOwnedSlugs('union-test@gmail.com', { fresh: true });
    expect(result).toEqual({ state: 'ok', slugs: ['bakso-sapi-premium', 'fu-kian'] });
  });

  it('says unavailable, never "owns nothing", when the database cannot answer', async () => {
    vi.stubEnv('MEMBERS_MOCK_SLUGS', '');
    vi.stubEnv('MEMBERS_ACCESS_URL', '');
    state.fail = true;
    expect(await getOwnedSlugs('ibu@yahoo.com')).toEqual({ state: 'unavailable' });
  });
});
