import { describe, expect, it } from 'vitest';
import { activeBonus, getLandingCopy, isShortLanding } from '@/app/data/landing-pages';
import { formatEnd } from '@/components/landing/OfferExtras';

const copy = getLandingCopy('bakso-sapi-premium');
if (!copy || isShortLanding(copy)) throw new Error('bakso copy missing');

const sampleBonus = { title: 'Bonus: Contoh', body: 'Contoh.', endsAt: '2026-12-14T23:59:59+07:00' };

describe('Dated bonus', () => {
  it('shows until its end time and disappears after', () => {
    expect(activeBonus(sampleBonus, new Date('2026-12-14T23:59:00+07:00'))).not.toBeNull();
    expect(activeBonus(sampleBonus, new Date('2026-12-15T00:00:01+07:00'))).toBeNull();
  });

  it('names the end date in WIB', () => {
    expect(formatEnd(sampleBonus.endsAt)).toBe('14 Desember');
  });
});

describe('Bakso offer', () => {
  it('has no bonus class (withdrawn 2 Dec 2026: nothing sold bundled)', () => {
    expect(copy.bonus).toBeUndefined();
  });

  it('has no "senilai" or made-up total value', () => {
    expect(JSON.stringify(copy)).not.toMatch(/senilai/i);
  });
});

describe('Bakso guarantee', () => {
  it('states the conditions on the first-screen line too', () => {
    expect(copy.guarantee?.short).toBe(
      'Praktik 2 kali dalam 30 hari, sudah dibantu Cece tapi baksonya belum kenyal? Uang kelas kembali penuh.',
    );
  });
});
