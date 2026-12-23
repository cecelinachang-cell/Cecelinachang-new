import { describe, expect, it } from 'vitest';
import { giftFor, readStory } from '@/lib/testimoni';
import { buildAnnounceEmail } from '@/lib/members/email';
import { openToken, sealToken } from '@/lib/members/token';

const photo = { type: 'image/jpeg', bytes: new Uint8Array([1, 2, 3]) };
const good = {
  course: 'bakso-sapi-premium',
  story: 'Dulu baksoku selalu keras, sekarang kenyal dan anak-anak minta tambah.',
  name: 'Ibu Lina',
  city: 'Medan',
  consent: 'nama',
  own: 'ya',
};

describe('giftFor', () => {
  it('gives Meat Pie first, then Fu Kian, then Go Hiong', () => {
    expect(giftFor(['bakso-sapi-premium'])).toBe('meat-pie');
    expect(giftFor(['meat-pie'])).toBe('fu-kian');
    expect(giftFor(['meat-pie', 'fu-kian'])).toBe('go-hiong-roll');
    expect(giftFor(['meat-pie', 'fu-kian', 'go-hiong-roll'])).toBeNull();
  });
});

describe('readStory', () => {
  it('accepts a complete story about an owned class', () => {
    const r = readStory({ ...good, age: '50-an', headline: '  Coba saja ' }, photo, ['bakso-sapi-premium']);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.ageRange).toBe('50-an');
      expect(r.value.headline).toBe('Coba saja');
    }
  });
  it('refuses a class the buyer does not own', () => {
    expect(readStory(good, photo, ['meat-pie']).ok).toBe(false);
  });
  it('needs a photo, a real story, a choice and the own-work tick', () => {
    expect(readStory(good, null, ['bakso-sapi-premium']).ok).toBe(false);
    expect(readStory({ ...good, story: 'enak' }, photo, ['bakso-sapi-premium']).ok).toBe(false);
    expect(readStory({ ...good, consent: 'boleh' }, photo, ['bakso-sapi-premium']).ok).toBe(false);
    expect(readStory({ ...good, own: undefined }, photo, ['bakso-sapi-premium']).ok).toBe(false);
  });
  it('needs a name only when it will be shown', () => {
    expect(readStory({ ...good, name: '' }, photo, ['bakso-sapi-premium']).ok).toBe(false);
    expect(readStory({ ...good, name: '', consent: 'anonim' }, photo, ['bakso-sapi-premium']).ok).toBe(true);
  });
  it('refuses other file types and unknown ages', () => {
    expect(readStory(good, { type: 'application/pdf', bytes: new Uint8Array([1]) }, ['bakso-sapi-premium']).ok).toBe(false);
    const r = readStory({ ...good, age: '33' }, photo, ['bakso-sapi-premium']);
    expect(r.ok && r.value.ageRange).toBe('');
  });
});

describe('buildAnnounceEmail', () => {
  const base = {
    watchLink: 'https://x/w',
    storyLink: 'https://x/cerita',
    stopLink: 'https://x/stop',
    classTitles: ['Kelas Bakso', 'Kelas <Otak>'],
    email: 'a@b.co',
  };
  it('lists every class, the gift, the honest-review line and the stop link', () => {
    const e = buildAnnounceEmail({ ...base, gift: { title: 'Kelas Meat Pie', price: 'Rp 399.000' } });
    expect(e.subject).toContain('Kelas Meat Pie');
    expect(e.html).toContain('Kelas Bakso');
    expect(e.html).toContain('Kelas &lt;Otak&gt;');
    expect(e.html).toContain('hadiahnya tetap untuk Kakak');
    expect(e.html).toContain('https://x/stop');
    expect(e.text).toContain('https://x/cerita');
  });
  it('names the member price when there is one, and says nothing about it otherwise', () => {
    const memberOffer = { title: 'Kelas <Lapis>', normal: 'Rp 799.000', price: 'Rp 719.100', percent: 10 };
    const e = buildAnnounceEmail({ ...base, gift: null, memberOffer });
    for (const part of [e.html, e.text]) {
      expect(part).toContain('Rp 719.100');
      expect(part).toContain('Hemat 10%');
      expect(part).toContain('tidak perlu kode');
    }
    expect(e.html).toContain('Kelas &lt;Lapis&gt;');
    expect(e.html).not.toMatch(/voucher/i);
    const without = buildAnnounceEmail({ ...base, gift: null, memberOffer: null });
    expect(without.html + without.text).not.toContain('harga murid');
  });
  it('leaves the gift out when there is none to give', () => {
    const e = buildAnnounceEmail({ ...base, gift: null });
    expect(e.html).not.toContain('https://x/cerita');
    expect(e.subject).not.toContain('hadiah');
  });
});

describe('stop token', () => {
  it('opens only as a stop token, never as a sign-in', async () => {
    const t = await sealToken('a@b.co', 'stop', 'secret-123');
    expect(await openToken(t, 'stop', 'secret-123')).toBe('a@b.co');
    expect(await openToken(t, 'link', 'secret-123')).toBeNull();
    expect(await openToken(t, 'session', 'secret-123')).toBeNull();
  });
});
