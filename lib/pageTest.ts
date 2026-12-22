/**
 * 50/50 page test, Dec 2026: the old plain Bakso page against today's class
 * page, for ad visitors only.
 *
 * Why: the share of ad visitors who tap "Bayar" fell from 5,4% (3–7 Dec) to
 * 1,1% (8–13 Dec). In those days the order page, the guarantee lines and the
 * whole-site redesign all went live, and the ad traffic changed too, so the
 * numbers alone can't say whether the page is the cause. This test can.
 *
 * - "lama": the plain page that ads opened until 12 Dec
 *   (components/landing/PlainLandingBody.tsx, the old split test's arm C).
 * - "baru": today's class page, /kursus/[slug] (components/kelas/ClassPage.tsx).
 *
 * Both pay buttons open the same order page, so only the page differs.
 *
 * middleware.ts deals each new visitor to /lp/[slug] one of the two, keeps it
 * in a cookie for 30 days, and rewrites (lama, the address bar stays on /lp)
 * or redirects (baru, exactly what every visitor got before this test).
 * Each page reports LP_View_LAMA / LP_View_BARU, LP_Checkout_… on a pay tap,
 * and the order page LP_Purchase_… when it is paid. How to read the result:
 * docs/page-test-dec-2026.md. Pure, so the edge middleware and tests share it.
 */
export type PageArm = 'lama' | 'baru';

export const PAGE_TEST_COOKIE = 'uji_halaman';
export const PAGE_TEST_MAX_AGE = 60 * 60 * 24 * 30;

/** Classes in the test. Empty since 22 Dec 2026, when the test ended: every visitor gets "baru". */
export const PAGE_TEST_SLUGS: ReadonlySet<string> = new Set<string>();

export function isPageTestOn(slug: string): boolean {
  return PAGE_TEST_SLUGS.has(slug);
}

function asArm(value: string | null | undefined): PageArm | null {
  const v = value?.trim().toLowerCase();
  return v === 'lama' || v === 'baru' ? v : null;
}

/**
 * The visitor's page: `?lp=lama|baru` (for checking a page by hand) wins,
 * then the cookie from an earlier visit, then a coin flip. `fresh` says
 * whether the cookie needs to be (re)written.
 */
export function choosePageArm(
  override: string | null | undefined,
  cookie: string | null | undefined,
  random: () => number = Math.random
): { arm: PageArm; fresh: boolean } {
  const forced = asArm(override);
  if (forced) return { arm: forced, fresh: forced !== asArm(cookie) };
  const saved = asArm(cookie);
  if (saved) return { arm: saved, fresh: false };
  return { arm: random() < 0.5 ? 'lama' : 'baru', fresh: true };
}

/** The arm in a `document.cookie` string, or null outside the test. */
export function readPageArmCookie(cookieHeader: string | null | undefined): PageArm | null {
  for (const part of (cookieHeader ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === PAGE_TEST_COOKIE) return asArm(decodeURIComponent(part.slice(eq + 1)));
  }
  return null;
}

/** Meta custom event name, e.g. LP_Checkout_BARU. */
export function pageTestEvent(step: 'View' | 'Checkout' | 'Purchase', arm: PageArm): string {
  return `LP_${step}_${arm.toUpperCase()}`;
}
