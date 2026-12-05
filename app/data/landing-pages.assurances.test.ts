import { describe, expect, it } from 'vitest';
import { activeAssurances, landingPages, type LandingCopy } from './landing-pages';

describe('activeAssurances', () => {
  const list = (landingPages['bakso-sapi-premium'] as LandingCopy).assurances;

  it('shows the first live Q&A line until it starts', () => {
    const before = activeAssurances(list, new Date('2026-12-13T18:59:00+07:00'));
    expect(before.map((a) => a.icon)).toEqual(['phone', 'clock', 'calendar']);
  });

  it('drops the dated line once the live Q&A has started', () => {
    const after = activeAssurances(list, new Date('2026-12-13T19:00:00+07:00'));
    expect(after.map((a) => a.icon)).toEqual(['phone', 'clock']);
  });

  it('promises no refund for access problems', () => {
    expect(JSON.stringify(list)).not.toMatch(/uang kembali/i);
  });
});
