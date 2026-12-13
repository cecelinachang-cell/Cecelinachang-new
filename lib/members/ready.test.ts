import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMembersReady, membersStatus, watchOnSiteHref, type MembersStatus } from './ready';

afterEach(() => vi.unstubAllEnvs());

const ready: MembersStatus = {
  signIn: true,
  email: true,
  access: true,
  muxSigning: true,
  muxKeyWorks: true,
  google: false,
  classesWithVideo: ['bakso-sapi-premium'],
};

function stubMuxKey(value: string) {
  vi.stubEnv('MUX_SIGNING_KEY_ID', 'key123');
  vi.stubEnv('MUX_SIGNING_KEY_PRIVATE', value);
}

describe('membersStatus', () => {
  it('says the Mux key works only when it can really sign', () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
    stubMuxKey(Buffer.from(pem).toString('base64'));
    expect(membersStatus()).toMatchObject({ muxSigning: true, muxKeyWorks: true });

    stubMuxKey('pasted-the-wrong-thing');
    expect(membersStatus()).toMatchObject({ muxSigning: true, muxKeyWorks: false });
  });

  it('answers only yes/no and slugs, never a setting value', () => {
    vi.stubEnv('MEMBER_SESSION_SECRET', 'super-secret-value');
    const json = JSON.stringify(membersStatus());
    expect(json).not.toContain('super-secret-value');
  });
});

describe('isMembersReady and watchOnSiteHref', () => {
  it('needs every part, and a video for the class', () => {
    expect(isMembersReady(ready)).toBe(true);
    expect(watchOnSiteHref('bakso-sapi-premium', ready)).toBe('/belajar/bakso-sapi-premium');
    expect(watchOnSiteHref('lapis-legit', ready)).toBeUndefined();
    for (const part of ['signIn', 'email', 'access', 'muxKeyWorks'] as const) {
      expect(isMembersReady({ ...ready, [part]: false })).toBe(false);
    }
    expect(isMembersReady({ ...ready, classesWithVideo: [] })).toBe(false);
  });
});
