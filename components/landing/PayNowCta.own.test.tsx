import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/lib/analytics', () => ({ trackConversion: () => {} }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function render(enabled: string, courseSlug: string) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_OWN_CHECKOUT_SLUGS', enabled);
  const { PayNowCta } = await import('./PayNowCta');
  return renderToStaticMarkup(<PayNowCta courseSlug={courseSlug} courseTitle="Kelas X" price="Rp 599.000" />);
}

describe('PayNowCta and our own order page', () => {
  it('still opens the Lynk checkout while the switch is off', async () => {
    const html = await render('', 'bakso-sapi-premium');
    expect(html).toContain('href="https://lynk.id/cecelinachang/yrjo962jjj6j/checkout');
    expect(html).not.toContain('/daftar/');
  });

  it('opens /daftar/<slug> for every class while the switch is on', async () => {
    expect(await render('bakso-sapi-premium', 'bakso-sapi-premium')).toContain('href="/daftar/bakso-sapi-premium"');
    expect(await render('bakso-sapi-premium', 'fu-kian')).toContain('href="/daftar/fu-kian"');
  });

  it('keeps the same button text', async () => {
    expect(await render('bakso-sapi-premium', 'bakso-sapi-premium')).toContain('Bayar Sekarang · Rp 599.000');
  });
});
