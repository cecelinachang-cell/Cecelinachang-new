import { getAllCourses } from '@/lib/courses';
import { getSql } from '@/lib/db';
import { SITE_URL } from '@/lib/links';
import { DEFAULT_PER_DAY, announceCounts, recentSends } from '@/lib/members/announce';
import { ensureTables } from '@/lib/members/buyers';
import { buildImlekEmail } from '@/lib/members/email';
import { IMLEK_CLASS, IMLEK_TARGET } from '@/lib/members/imlekLink';
import { memberPriceNow } from '@/lib/members/offer';
import { READY_LINK_MS, STOP_LINK_MS, sealToken } from '@/lib/members/token';
import { formatRupiah } from '@/lib/ownCheckout';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';
import { ensureTestimoniTables, getSetting } from '@/lib/testimoni';

/**
 * One email, once, to buyers who do not own the Lapis Legit class: the class
 * for Imlek (6 February 2027) at the member price.
 *
 * Off until someone turns it on (POST /api/belajar/imlek {action:"start"}).
 * Even then nothing goes out outside the dates below, while the old-buyer
 * announcement still has people waiting, or when Lynk does not confirm the
 * member price. The two campaigns share one daily limit (Resend's free plan
 * sends 100 a day, and sign-in links need some of those).
 */
export const IMLEK_SETTING = 'imlek_2027';
/** 5 January 2027 00:00 up to the end of 31 January 2027, Jakarta time. */
export const IMLEK_FROM = new Date('2027-01-05T00:00:00+07:00');
export const IMLEK_UNTIL = new Date('2027-02-01T00:00:00+07:00');

/** Someone who just got a class is left alone for a week. */
const QUIET_MS = 7 * 24 * 60 * 60 * 1000;
const GAP_MS = 650; // Resend: about 2 requests a second
const BATCH_MS = 90_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function inImlekWindow(now: Date): boolean {
  return now >= IMLEK_FROM && now < IMLEK_UNTIL;
}

/** Owns a class but not this one, got none in the last week, never asked to stop, never sent this before. */
async function recipients(now: Date, limit: number): Promise<string[]> {
  await Promise.all([ensureTables(), ensureTestimoniTables()]);
  const quietSince = new Date(now.getTime() - QUIET_MS).toISOString();
  const rows = (await getSql()`select b.email from class_buyers b
    where not exists (select 1 from class_buyers x where x.email = b.email
        and (x.course_slug = ${IMLEK_CLASS} or x.granted_at > ${quietSince}))
      and not exists (select 1 from announce_log l where l.email = b.email and l.stopped_at is not null)
      and not exists (select 1 from imlek_log i where i.email = b.email)
    group by b.email
    order by min(b.granted_at), b.email
    limit ${limit}`) as { email: string }[];
  return rows.map((r) => r.email);
}

type Offer = { classTitle: string; duration: string | null; normalPrice: string; memberPrice: string };

/** The class and its two prices as Lynk bills them now, or why the email cannot go out. */
async function loadOffer(): Promise<{ ok: true; offer: Offer } | { ok: false; reason: string }> {
  const price = await memberPriceNow(IMLEK_CLASS);
  if (!price.ok) return { ok: false, reason: `no member price (${price.code})` };
  const course = (await getAllCourses()).find((c) => c.slug === IMLEK_CLASS);
  if (!course) return { ok: false, reason: 'class not in the catalogue' };
  return {
    ok: true,
    offer: {
      classTitle: `Kelas ${course.title.replace(/^kelas\s+/i, '')}`,
      duration: course.duration || null,
      normalPrice: formatRupiah(price.normal),
      memberPrice: formatRupiah(price.price),
    },
  };
}

const offerLink = (token: string) => `${SITE_URL}/api/belajar/link?t=${token}&ke=${IMLEK_TARGET}`;
const stopLinkFor = (token: string) => `${SITE_URL}/api/belajar/berhenti?t=${token}`;

/** The email as it would look today, for a made-up buyer: its links open nothing, and nothing is sent. */
export async function previewImlek(): Promise<{ ok: true; subject: string; text: string; html: string } | { ok: false; reason: string }> {
  const loaded = await loadOffer();
  if (!loaded.ok) return loaded;
  return {
    ok: true,
    ...buildImlekEmail({ ...loaded.offer, offerLink: offerLink('CONTOH'), stopLink: stopLinkFor('CONTOH'), email: 'contoh@example.com' }),
  };
}

/** One email. The row is claimed first, so two runs never email the same person twice. Returns the error's kind, never an address. */
async function sendOne(email: string, offer: Offer, secret: string, now: Date): Promise<{ result: 'sent' | 'failed' | 'skipped'; error?: string }> {
  const sql = getSql();
  const claimed = await sql`insert into imlek_log (email, sent_at) values (${email}, ${now.toISOString()})
    on conflict (email) do nothing returning email`;
  if (!claimed.length) return { result: 'skipped' };
  try {
    const link = await sealToken(email, 'link', secret, Date.now(), READY_LINK_MS);
    const stopLink = stopLinkFor(await sealToken(email, 'stop', secret, Date.now(), STOP_LINK_MS));
    const message = {
      from: FROM_ADDRESS,
      replyTo: REPLY_TO_ADDRESS,
      to: [email],
      ...buildImlekEmail({ ...offer, offerLink: offerLink(link), stopLink, email }),
      headers: { 'List-Unsubscribe': `<${stopLink}>` },
    };
    let { error } = await resend.emails.send(message);
    if (error && /rate_limit/i.test(error.name ?? '')) {
      await sleep(2000);
      ({ error } = await resend.emails.send(message));
    }
    if (error) throw new Error(`${error.name ?? 'error'}: ${error.message}`);
    return { result: 'sent' };
  } catch (err) {
    // Released, so a later run tries again.
    await sql`delete from imlek_log where email = ${email}`.catch(() => {});
    const error = (err instanceof Error ? err.message : String(err)).replaceAll(email, '…').slice(0, 200);
    console.error('Imlek email failed:', error);
    return { result: 'failed', error };
  }
}

export interface ImlekRun {
  on: boolean;
  sent: number;
  failed: number;
  skipped: number;
  /** Why nothing was sent, or why the batch ended early. */
  reason: string | null;
}

/** One day's batch, only when every condition holds. Counts only, never addresses. Stops at the first failure (likely the daily limit). */
export async function sendImlekBatch({ now = new Date(), stopAt = Infinity }: { now?: Date; stopAt?: number } = {}): Promise<ImlekRun> {
  const started = Date.now();
  const run: ImlekRun = { on: false, sent: 0, failed: 0, skipped: 0, reason: null };
  const because = (reason: string): ImlekRun => ({ ...run, reason });

  if ((await getSetting(IMLEK_SETTING)) !== 'on') return because('off');
  run.on = true;
  if (!inImlekWindow(now)) return because('outside 5-31 January 2027');
  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isResendConfigured()) return because('email or sign-in not set up');
  if ((await announceCounts()).waiting > 0) return because('announcement still has people waiting');
  const recent = await recentSends(now);
  const room = DEFAULT_PER_DAY - recent.announce - recent.imlek;
  if (room <= 0) return because('daily limit reached');
  const emails = await recipients(now, room);
  if (!emails.length) return because('nobody left');
  const loaded = await loadOffer();
  if (!loaded.ok) return because(loaded.reason);

  const endAt = Math.min(started + BATCH_MS, stopAt, started + (IMLEK_UNTIL.getTime() - now.getTime()));
  for (const email of emails) {
    if (Date.now() >= endAt) return because('out of time, the rest go with the next run');
    const { result, error } = await sendOne(email, loaded.offer, secret, now);
    run[result] += 1;
    if (result === 'failed') return because(error ?? 'failed');
    await sleep(GAP_MS);
  }
  return run;
}

/** Counts for the switch, and how many who got the email own the class since. */
export async function imlekCounts(now = new Date()): Promise<{
  on: boolean;
  inWindow: boolean;
  waiting: number;
  sent: number;
  bought: number;
  announcementWaiting: number;
}> {
  const waiting = (await recipients(now, 100_000)).length;
  const [r] = (await getSql()`select count(*)::int as sent,
      (select count(*)::int from imlek_log i join class_buyers b on b.email = i.email
        and b.course_slug = ${IMLEK_CLASS} and b.granted_at > i.sent_at) as bought
    from imlek_log`) as { sent: number; bought: number }[];
  return {
    on: (await getSetting(IMLEK_SETTING)) === 'on',
    inWindow: inImlekWindow(now),
    waiting,
    ...r,
    announcementWaiting: (await announceCounts()).waiting,
  };
}
