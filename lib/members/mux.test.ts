import { generateKeyPairSync, createVerify } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_SECONDS, playbackTokens } from './mux';

afterEach(() => vi.unstubAllEnvs());

describe('playbackTokens', () => {
  it('is null until the signing key is set', () => {
    vi.stubEnv('MUX_SIGNING_KEY_ID', '');
    vi.stubEnv('MUX_SIGNING_KEY_PRIVATE', '');
    expect(playbackTokens('abc')).toBeNull();
  });

  it('signs RS256 tokens Mux can verify, one per audience', () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
    vi.stubEnv('MUX_SIGNING_KEY_ID', 'key123');
    // Mux shows the private key base64-encoded.
    vi.stubEnv('MUX_SIGNING_KEY_PRIVATE', Buffer.from(pem).toString('base64'));
    const now = 1_800_000_000_000;
    const tokens = playbackTokens('PLAYBACK', now)!;
    for (const [token, aud] of [
      [tokens.playback, 'v'],
      [tokens.thumbnail, 't'],
      [tokens.storyboard, 's'],
    ] as const) {
      const [h, p, sig] = token.split('.');
      expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT', kid: 'key123' });
      const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
      expect(payload).toEqual({ sub: 'PLAYBACK', aud, exp: now / 1000 + TOKEN_SECONDS, kid: 'key123' });
      const verify = createVerify('RSA-SHA256');
      verify.update(`${h}.${p}`);
      expect(verify.verify(publicKey, Buffer.from(sig, 'base64url'))).toBe(true);
    }
  });
});
