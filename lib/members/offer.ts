import { getAllCourses } from '@/lib/courses';
import { isDbConfigured } from '@/lib/db';
import { isProduction } from '@/lib/members/access';
import { isVoucherCode, normalizeVoucher, ownCheckoutPath } from '@/lib/ownCheckout';
import { quoteOwnOrder } from '@/lib/ownCheckoutServer';
import { getSetting } from '@/lib/testimoni';

/**
 * "Harga murid": the price of a next class for someone who already owns one,
 * shown only inside Kelas Saya (/belajar).
 *
 * The discount is a voucher made in Lynk; Lynk alone decides what it takes
 * off and for which classes. So the site types no discount anywhere: it asks
 * Lynk what the class costs with the voucher, and when Lynk does not answer
 * with a lower price (no voucher set, refused, class hidden on Lynk, Lynk
 * slow), the buyer simply sees the normal price.
 *
 * The code lives in the database (site_settings), never in this public
 * repository. POST /api/belajar/harga-murid sets it.
 */
export const VOUCHER_SETTING = 'voucher_murid';

export interface MemberPrice {
  /** What Lynk bills today without the voucher. */
  normal: number;
  /** What Lynk bills with it. */
  price: number;
  /** Our order page with the voucher applied. */
  href: string;
}

const KEEP_MS = 10 * 60 * 1000;
/** Lynk being down is asked again sooner than a clear "no". */
const KEEP_DOWN_MS = 60 * 1000;
/** Kelas Saya never waits longer than this for Lynk. */
export const WAIT_MS = 2500;

type Check = { state: 'accepted'; normal: number; price: number } | { state: 'refused'; code: string };

const kept = new Map<string, { until: number; check: Check }>();
const asking = new Map<string, Promise<Check>>();

/** The voucher in use, or null. Previews without a database can set MEMBER_VOUCHER_PREVIEW. */
export async function memberVoucher(): Promise<string | null> {
  let raw: string | null | undefined = null;
  if (isDbConfigured()) {
    try {
      raw = await getSetting(VOUCHER_SETTING);
    } catch (err) {
      console.error('Member price: setting unavailable:', err instanceof Error ? err.message : err);
    }
  } else if (!isProduction()) {
    raw = process.env.MEMBER_VOUCHER_PREVIEW;
  }
  const code = normalizeVoucher(raw ?? '');
  return isVoucherCode(code) ? code : null;
}

async function ask(slug: string, voucher: string): Promise<Check> {
  const res = await quoteOwnOrder({ courseSlug: slug, addons: [], voucher });
  if (!res.ok) return { state: 'refused', code: res.code };
  const { subtotal, discount, total } = res.quote;
  // Accepted but worth nothing on this class: there is no member price to show.
  if (!(discount > 0) || !(total > 0) || total >= subtotal) return { state: 'refused', code: 'NO_DISCOUNT' };
  return { state: 'accepted', normal: subtotal, price: total };
}

/** One question to Lynk per class and voucher at a time; the answer is kept even if the page stopped waiting. */
function check(slug: string, voucher: string, fresh = false): Promise<Check> {
  const key = `${voucher}:${slug}`;
  const hit = kept.get(key);
  if (!fresh && hit && hit.until > Date.now()) return Promise.resolve(hit.check);
  const running = asking.get(key);
  if (running) return running;
  const run = ask(slug, voucher)
    .catch((err): Check => {
      console.error('Member price: check failed:', err instanceof Error ? err.message : err);
      return { state: 'refused', code: 'LYNK_DOWN' };
    })
    .then((result) => {
      const down = result.state === 'refused' && /DOWN|NETWORK|RATE|HTTP_5/.test(result.code);
      if (kept.size > 200) kept.clear();
      kept.set(key, { until: Date.now() + (down ? KEEP_DOWN_MS : KEEP_MS), check: result });
      return result;
    })
    .finally(() => asking.delete(key));
  asking.set(key, run);
  return run;
}

/** Our order page, with the voucher applied by itself when there is one. */
function orderHref(slug: string, voucher: string | null, tags: Record<string, string>): string {
  return `${ownCheckoutPath(slug)}?${new URLSearchParams({ ...(voucher ? { voucher } : {}), ...tags })}`;
}

/**
 * Where an email's member-price button lands: the same order page as the
 * "Harga murid" card. Made at the tap, so the voucher is never in the email.
 * The order page checks the voucher with Lynk itself, so nobody waits here.
 */
export async function memberOrderPath(slug: string, tags: Record<string, string>): Promise<string> {
  return orderHref(slug, await memberVoucher(), tags);
}

/** One class's member price, asked now and waited for (an email must not go out with a guess), or why there is none. */
export async function memberPriceNow(slug: string): Promise<{ ok: true; normal: number; price: number } | { ok: false; code: string }> {
  const voucher = await memberVoucher();
  if (!voucher) return { ok: false, code: 'NO_VOUCHER' };
  const c = await check(slug, voucher, true);
  return c.state === 'accepted' ? { ok: true, normal: c.normal, price: c.price } : { ok: false, code: c.code };
}

/** The member price of each class that has one. Any trouble means "not in the answer", never an error. */
export async function memberPrices(slugs: string[], from: string): Promise<Record<string, MemberPrice>> {
  const voucher = slugs.length ? await memberVoucher() : null;
  if (!voucher) return {};
  const found: Record<string, MemberPrice> = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), WAIT_MS);
  });
  await Promise.all(
    slugs.map(async (slug) => {
      const result = await Promise.race([check(slug, voucher), tooLong]);
      if (result?.state !== 'accepted') return;
      const tags = { utm_source: 'kelas-saya', utm_medium: 'members', utm_content: from };
      found[slug] = { normal: result.normal, price: result.price, href: orderHref(slug, voucher, tags) };
    }),
  );
  clearTimeout(timer);
  return found;
}

/**
 * The member price of every class that has one, for a batch of emails. Asked one
 * class at a time (Lynk allows 30 price checks a minute for the store) and never
 * longer than maxMs: a class without an answer by then is left out.
 */
export async function memberPriceList(slugs: string[], maxMs = 20_000): Promise<Record<string, { normal: number; price: number }>> {
  const voucher = slugs.length ? await memberVoucher() : null;
  if (!voucher) return {};
  const found: Record<string, { normal: number; price: number }> = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  const tooLong = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      over = true;
      resolve(null);
    }, maxMs);
  });
  for (const slug of slugs) {
    if (over) break;
    const result = await Promise.race([check(slug, voucher), tooLong]);
    if (result?.state === 'accepted') found[slug] = { normal: result.normal, price: result.price };
  }
  clearTimeout(timer);
  return found;
}

/** For the switch: what Lynk says about the voucher on every class, asked now. */
export async function voucherReport(voucher: string): Promise<{ slug: string; accepted: boolean; normal?: number; price?: number; code?: string }[]> {
  const report = [];
  // One after the other: Lynk allows 30 price checks a minute for the store.
  for (const { slug } of await getAllCourses()) {
    const c = await check(slug, voucher, true);
    report.push(c.state === 'accepted' ? { slug, accepted: true, normal: c.normal, price: c.price } : { slug, accepted: false, code: c.code });
  }
  return report;
}

/** Tests only. */
export function forgetMemberPrices(): void {
  kept.clear();
  asking.clear();
}
