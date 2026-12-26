import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { sealToken } from '@/lib/members/token';
import { GET } from './route';

const SECRET = 'test-secret';
beforeEach(() => vi.stubEnv('MEMBER_SESSION_SECRET', SECRET));

async function open(query: string, token?: string) {
  const t = token ?? (await sealToken('a@gmail.com', 'link', SECRET));
  const res = await GET(new NextRequest(`https://x.test/api/belajar/link?t=${t}${query}`));
  const to = new URL(res.headers.get('location') ?? '');
  return { host: to.host, path: to.pathname + to.search, signedIn: Boolean(res.headers.get('set-cookie')) };
}

describe('the button in our emails', () => {
  it('opens the class video when the email is about one class', async () => {
    expect(await open('&kelas=meat-pie')).toEqual({ host: 'x.test', path: '/belajar/meat-pie', signedIn: true });
  });

  it('opens the list without a class, or with something that is not one', async () => {
    for (const q of ['', '&kelas=', '&kelas=//evil.example', '&kelas=../admin']) {
      expect(await open(q)).toEqual({ host: 'x.test', path: '/belajar', signedIn: true });
    }
  });

  it('still opens the story form', async () => {
    expect((await open('&ke=testimoni')).path).toBe('/belajar/testimoni');
  });

  it('opens the Lapis order page with the member price applied (the Imlek email)', async () => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('MEMBER_VOUCHER_PREVIEW', 'MURIDCONTOH');
    const tags = 'utm_source=email&utm_medium=imlek&utm_content=lapis-legit';
    expect(await open('&ke=lapis')).toEqual({ host: 'x.test', path: `/daftar/lapis-legit?voucher=MURIDCONTOH&${tags}`, signedIn: true });
    vi.stubEnv('MEMBER_VOUCHER_PREVIEW', '');
    expect((await open('&ke=lapis')).path).toBe(`/daftar/lapis-legit?${tags}`);
    expect(await open('&ke=lapis', 'rusak')).toEqual({ host: 'x.test', path: '/belajar?link=habis&kelas=lapis-legit', signedIn: false });
  });

  it('an expired link remembers the class for the next one, and signs nobody in', async () => {
    expect(await open('&kelas=meat-pie', 'rusak')).toEqual({ host: 'x.test', path: '/belajar?link=habis&kelas=meat-pie', signedIn: false });
    expect((await open('&kelas=//evil.example', 'rusak')).path).toBe('/belajar?link=habis');
  });
});
