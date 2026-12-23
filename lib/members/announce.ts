import { getAllCourses } from '@/lib/courses';
import { getSql } from '@/lib/db';
import { SITE_URL } from '@/lib/links';
import { otherClasses, ownedClasses } from '@/lib/members/classes';
import { buildAnnounceEmail } from '@/lib/members/email';
import { memberPriceList } from '@/lib/members/offer';
import { READY_LINK_MS, STOP_LINK_MS, sealToken } from '@/lib/members/token';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';
import { formatRupiah } from '@/lib/ownCheckout';
import { ensureTestimoniTables, getSetting, giftFor } from '@/lib/testimoni';

/**
 * The one-time email to buyers from before the website (moved over from
 * Google Drive on 22 Dec 2026): one email per person, listing all their
 * classes, plus the free class for a story with a photo, and the member
 * price of a next class (since 23 Dec 2026).
 *
 * Off until someone turns it on (POST /api/belajar/umumkan {action:"start"}),
 * then a batch goes out with each daily sweep. Resend's free plan sends 100
 * a day, and sign-in links need some of those, so a day's batch stays small.
 */
export const ANNOUNCE_SETTING = 'umumkan';
export const DEFAULT_PER_DAY = 60;

/** Resend allows about 2 requests a second; 11 sends in one second failed on 22 Dec 2026. */
const GAP_MS = 650;
/** A batch stops starting new emails after this, well inside the routes' 120 s. */
const BATCH_MS = 90_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The last send error's kind (never an address), for the switch's answer. */
let lastError: string | null = null;

/**
 * What each campaign sent lately, for the limit they share. 20 hours, not 24:
 * the daily cron may fire a little earlier than the day before.
 */
export async function recentSends(now = new Date()): Promise<{ announce: number; imlek: number }> {
  await ensureTestimoniTables();
  const since = new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString();
  const [r] = (await getSql()`select (select count(*)::int from announce_log where sent_at > ${since}) as announce,
    (select count(*)::int from imlek_log where sent_at > ${since}) as imlek`) as { announce: number; imlek: number }[];
  return r;
}

type Pending = { email: string; slugs: string[] };

async function pending(limit: number): Promise<Pending[]> {
  await ensureTestimoniTables();
  const rows = (await getSql()`select b.email, array_agg(distinct a.course_slug) as slugs
    from class_buyers b
    join class_buyers a on a.email = b.email
    left join announce_log l on l.email = b.email
    where b.source = 'drive' and l.email is null
    group by b.email
    order by min(b.granted_at), b.email
    limit ${limit}`) as { email: string; slugs: string[] }[];
  return rows;
}

export async function announceCounts(): Promise<{
  waiting: number;
  sent: number;
  stopped: number;
  on: boolean;
}> {
  await ensureTestimoniTables();
  const sql = getSql();
  const [w] = (await sql`select count(distinct b.email)::int as n from class_buyers b
    left join announce_log l on l.email = b.email where b.source = 'drive' and l.email is null`) as {
    n: number;
  }[];
  const [s] = (await sql`select count(*) filter (where sent_at is not null)::int as sent,
    count(*) filter (where stopped_at is not null)::int as stopped from announce_log`) as {
    sent: number;
    stopped: number;
  }[];
  return {
    waiting: w.n,
    sent: s.sent,
    stopped: s.stopped,
    on: (await getSetting(ANNOUNCE_SETTING)) === 'on',
  };
}

type Prices = Record<string, { normal: number; price: number }>;
type Course = { slug: string; title: string; price: string; students: number };

const kelas = (title: string) => `Kelas ${title.replace(/^kelas\s+/i, '')}`;

/**
 * The member price the email names: the first class Kelas Saya offers this buyer
 * that has one, so the button leads to the same class and price. Never the class
 * they can get free for a story. The percentage comes from Lynk's two prices.
 */
export function memberOfferFor(
  slugs: string[],
  courses: Course[],
  prices: Prices,
): { title: string; normal: string; price: string; percent: number } | null {
  const gift = giftFor(slugs);
  const shown = otherClasses(courses, slugs, ownedClasses(courses, slugs)[0]?.slug).slice(0, 3);
  for (const c of shown) {
    const p = prices[c.slug];
    if (!p || c.slug === gift) continue;
    const percent = Math.floor(((p.normal - p.price) * 100) / p.normal);
    if (percent < 1) continue;
    return { title: kelas(c.title), normal: formatRupiah(p.normal), price: formatRupiah(p.price), percent };
  }
  return null;
}

/** Sends one announcement. The row is claimed first, so two runs never email the same person twice. */
export async function sendAnnounce(
  email: string,
  slugs: string[],
  courses: Course[],
  prices?: Prices,
): Promise<'sent' | 'failed' | 'skipped'> {
  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isResendConfigured()) return 'skipped';
  const sql = getSql();
  const claimed =
    await sql`insert into announce_log (email, sent_at) values (${email}, now()) on conflict (email) do nothing returning email`;
  if (!claimed.length) return 'skipped';
  try {
    const bySlug = new Map(courses.map((c) => [c.slug, c]));
    const title = (slug: string) => {
      const t = bySlug.get(slug)?.title;
      return t ? kelas(t) : null;
    };
    const classTitles = slugs.map(title).filter((t): t is string => Boolean(t));
    const giftSlug = giftFor(slugs);
    const gift = giftSlug
      ? {
          title: title(giftSlug) ?? 'satu kelas',
          price: bySlug.get(giftSlug)?.price ?? null,
        }
      : null;
    const memberOffer = memberOfferFor(slugs, courses, prices ?? (await memberPriceList(courses.map((c) => c.slug))));
    const link = await sealToken(email, 'link', secret, Date.now(), READY_LINK_MS);
    const stop = await sealToken(email, 'stop', secret, Date.now(), STOP_LINK_MS);
    const stopLink = `${SITE_URL}/api/belajar/berhenti?t=${stop}`;
    const { subject, html, text } = buildAnnounceEmail({
      watchLink: `${SITE_URL}/api/belajar/link?t=${link}`,
      storyLink: `${SITE_URL}/api/belajar/link?t=${link}&ke=testimoni`,
      stopLink,
      classTitles: classTitles.length ? classTitles : ['Kelas kamu'],
      gift,
      memberOffer,
      email,
    });
    const message = {
      from: FROM_ADDRESS,
      replyTo: REPLY_TO_ADDRESS,
      to: [email],
      subject,
      html,
      text,
      headers: { 'List-Unsubscribe': `<${stopLink}>` },
    };
    let { error } = await resend.emails.send(message);
    if (error && /rate_limit/i.test(error.name ?? '')) {
      await sleep(2000);
      ({ error } = await resend.emails.send(message));
    }
    if (error) {
      lastError = `${error.name ?? 'error'}: ${error.message}`.slice(0, 200);
      await sql`delete from announce_log where email = ${email} and stopped_at is null`;
      console.error(`Announcement failed: ${error.message}`);
      return 'failed';
    }
    return 'sent';
  } catch (err) {
    await sql`delete from announce_log where email = ${email} and stopped_at is null`.catch(() => {});
    console.error('Announcement failed:', err instanceof Error ? err.message : err);
    return 'failed';
  }
}

/** One day's batch, only while switched on. Counts only, never addresses. Stops at the first failure (likely the daily limit). */
export async function sendAnnounceBatch(
  limit = DEFAULT_PER_DAY,
): Promise<{ sent: number; failed: number; skipped: number; on: boolean; lastError: string | null }> {
  const count = { sent: 0, failed: 0, skipped: 0, on: false, lastError: null as string | null };
  lastError = null;
  if ((await getSetting(ANNOUNCE_SETTING)) !== 'on') return count;
  count.on = true;
  const room = Math.max(0, limit - (await recentSends()).imlek);
  const courses = await getAllCourses();
  const stopAt = Date.now() + BATCH_MS;
  const people = await pending(room);
  // Asked once for the whole batch; no answer from Lynk only means the emails go without the member price.
  const prices = people.length ? await memberPriceList(courses.map((c) => c.slug)) : {};
  for (const p of people) {
    if (Date.now() > stopAt) break; // the rest go with the next run
    const r = await sendAnnounce(p.email, p.slugs, courses, prices);
    count[r] += 1;
    if (r === 'failed') {
      count.lastError = lastError;
      break;
    }
    await sleep(GAP_MS);
  }
  return count;
}

/** The no-more-email link: marks the address so it is never sent the announcement (or a later one). */
export async function stopAnnounce(email: string): Promise<void> {
  await ensureTestimoniTables();
  await getSql()`insert into announce_log (email, stopped_at) values (${email}, now())
    on conflict (email) do update set stopped_at = coalesce(announce_log.stopped_at, now())`;
}
