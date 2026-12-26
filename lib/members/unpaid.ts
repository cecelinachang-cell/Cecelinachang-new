import { getCourseBySlug } from '@/lib/courses';
import { getSql } from '@/lib/db';
import { SITE_URL } from '@/lib/links';
import { confirmOrder, ensureTables, isBuyerListConfigured } from '@/lib/members/buyers';
import { STOP_LINK_MS, sealToken } from '@/lib/members/token';
import { buildUnpaidEmail } from '@/lib/members/unpaidEmail';
import { sendReadyEmail } from '@/lib/members/welcome';
import { deadlineText, formatRupiah } from '@/lib/ownCheckout';
import { loadCheckoutOptions, readOwnOrder } from '@/lib/ownCheckoutServer';
import { FROM_ADDRESS, REPLY_TO_ADDRESS, isResendConfigured, resend } from '@/lib/resend';
import { ensureTestimoniTables, getSetting, setSetting } from '@/lib/testimoni';

/**
 * Reminders for orders made on our page that nobody paid: one email about an
 * hour after the order, one the next day, then silence. Lynk is always asked
 * first, so someone who paid gets the class instead of a reminder.
 *
 * Off until switched on (POST /api/belajar/pengingat {action:"start"}). The
 * switch stores the moment it was turned on, and only later orders are
 * reminded: earlier ones were already followed up by hand.
 *
 * Vercel's daily cron alone cannot send "an hour later", so page visits also
 * wake it (nudgeUnpaid, after the answer is sent). A row in site_settings lets
 * one run through every 10 minutes, whichever server it starts on.
 */
export const UNPAID_SETTING = 'pengingat';
const RUN_KEY = 'pengingat_jalan';

const HOUR = 60 * 60 * 1000;
const FIRST_AFTER_MS = HOUR;
const SECOND_AFTER_MS = 20 * HOUR;
const BETWEEN_MS = 12 * HOUR;
const GAP_MS = 650; // Resend: about 2 requests a second
const RUN_MS = 40_000;
const MAX_PER_RUN = 15;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 08.00 to 20.59 in Jakarta: nobody gets a payment email at night. */
export function isDaytime(now: Date): boolean {
  const hour = (now.getUTCHours() + 7) % 24;
  return hour >= 8 && hour < 21;
}

/** Which reminder is due, from the order's age and those already sent to this buyer for this class. */
export function dueStep(createdAt: Date, sent: number, lastSentAt: Date | null, now: Date): 1 | 2 | null {
  if (!isDaytime(now)) return null;
  const age = now.getTime() - createdAt.getTime();
  if (sent === 0) return age >= FIRST_AFTER_MS ? 1 : null;
  if (sent === 1 && lastSentAt) return age >= SECOND_AFTER_MS && now.getTime() - lastSentAt.getTime() >= BETWEEN_MS ? 2 : null;
  return null;
}

let table: Promise<void> | null = null;
export function ensureReminderTable(): Promise<void> {
  table ??= (async () => {
    await Promise.all([ensureTables(), ensureTestimoniTables()]);
    await getSql()`create table if not exists pay_reminders (
      order_id text not null,
      step integer not null,
      email text not null,
      course_slug text not null,
      sent_at timestamptz not null default now(),
      primary key (order_id, step)
    )`;
    // 'whatsapp' when the assistant's message took the place of the second email (lib/members/unpaidWa.ts).
    await getSql()`alter table pay_reminders add column if not exists channel text not null default 'email'`;
  })().catch((err) => {
    table = null;
    throw err;
  });
  return table;
}

interface Candidate {
  order_id: string;
  email: string;
  course_slug: string;
  created_at: Date | string;
  sent: number;
  last_sent: Date | string | null;
}

/**
 * The newest unpaid order per buyer and class from the last 3 days, leaving
 * out buyers who own the class by now, paid another order for it, or asked for
 * no more email.
 */
async function candidates(since: string): Promise<Candidate[]> {
  return (await getSql()`select * from (
      select distinct on (o.email, o.course_slug) o.order_id, o.email, o.course_slug, o.created_at, o.paid_at,
        (select count(*)::int from pay_reminders r where r.email = o.email and r.course_slug = o.course_slug
          and r.sent_at > now() - interval '14 days') as sent,
        (select max(r.sent_at) from pay_reminders r where r.email = o.email and r.course_slug = o.course_slug) as last_sent
      from own_orders o
      where o.created_at > now() - interval '3 days' and o.created_at >= ${since}::timestamptz
        and not exists (select 1 from class_buyers b where b.email = o.email and b.course_slug = o.course_slug)
        and not exists (select 1 from announce_log l where l.email = o.email and l.stopped_at is not null)
      order by o.email, o.course_slug, o.created_at desc
    ) newest
    where paid_at is null and sent < 2 and created_at <= now() - interval '1 hour'
    order by created_at desc limit 50`) as Candidate[];
}

export interface UnpaidRun {
  on: boolean;
  checked: number;
  sent: number;
  paid: number;
  failed: number;
}

/** Sends the reminders due now. Answers counts only, never an address. */
export async function runUnpaidReminders(now = new Date()): Promise<UnpaidRun> {
  const run: UnpaidRun = { on: false, checked: 0, sent: 0, paid: 0, failed: 0 };
  const secret = process.env.MEMBER_SESSION_SECRET;
  if (!secret || !isBuyerListConfigured() || !isResendConfigured()) return run;
  await ensureReminderTable();
  const since = await getSetting(UNPAID_SETTING);
  if (!since || since === 'off') return run;
  run.on = true;
  if (!isDaytime(now) || !(await claimRun())) return run;

  const sql = getSql();
  const stopAt = Date.now() + RUN_MS;
  for (const c of await candidates(since)) {
    if (run.checked >= MAX_PER_RUN || Date.now() > stopAt) break;
    const step = dueStep(new Date(c.created_at), c.sent, c.last_sent ? new Date(c.last_sent) : null, now);
    if (!step) continue;
    run.checked += 1;

    // Paid after all: the class and the "kelas siap" email, not a reminder.
    const grant = await confirmOrder(c.order_id);
    if (grant) {
      await sendReadyEmail(grant, SITE_URL);
      run.paid += 1;
      continue;
    }
    // Also fills the bank names readOwnOrder uses.
    const options = await loadCheckoutOptions(c.course_slug);
    const read = await readOwnOrder(c.order_id);
    // Lynk did not answer: say nothing now rather than guess whether it is paid.
    if (!read.ok || read.order.status === 'PAID' || !options.ok) continue;
    const course = await getCourseBySlug(c.course_slug);
    if (!course) continue;

    const claimed = await sql`insert into pay_reminders (order_id, step, email, course_slug)
      values (${c.order_id}, ${step}, ${c.email}, ${c.course_slug}) on conflict do nothing returning order_id`;
    if (!claimed.length) continue;
    try {
      const { order } = read;
      const open = order.status === 'PENDING' && (!order.expiresAt || new Date(order.expiresAt).getTime() - now.getTime() > 10 * 60 * 1000);
      const stop = await sealToken(c.email, 'stop', secret, Date.now(), STOP_LINK_MS);
      const stopLink = `${SITE_URL}/api/belajar/berhenti?t=${stop}`;
      const tags = `utm_source=email&utm_medium=pengingat&utm_content=ke-${step}`;
      const { subject, html, text } = buildUnpaidEmail({
        step,
        classTitle: `Kelas ${course.title.replace(/^kelas\s+/i, '')}`,
        price: course.price,
        pay: open
          ? {
              bank: order.vaNumber ? order.methodLabel || null : null,
              vaNumber: order.vaNumber ?? null,
              total: formatRupiah(order.total),
              deadline: deadlineText(order.expiresAt, now, { absolute: true }),
            }
          : null,
        payLink: open
          ? `${SITE_URL}/api/checkout/lanjut?kelas=${c.course_slug}&pesanan=${c.order_id}&ke=${step}`
          : `${SITE_URL}/daftar/${c.course_slug}?${tags}`,
        stopLink,
      });
      const { error } = await resend.emails.send(
        { from: FROM_ADDRESS, replyTo: REPLY_TO_ADDRESS, to: [c.email], subject, html, text, headers: { 'List-Unsubscribe': `<${stopLink}>` } },
        { idempotencyKey: `pengingat/${c.order_id}/${step}` },
      );
      if (error) throw new Error(`${error.name ?? 'error'}: ${error.message}`);
      run.sent += 1;
    } catch (err) {
      // Released, so the next run tries again.
      await sql`delete from pay_reminders where order_id = ${c.order_id} and step = ${step}`.catch(() => {});
      console.error('Unpaid reminder failed:', err instanceof Error ? err.message : err);
      run.failed += 1;
      break;
    }
    await sleep(GAP_MS);
  }
  return run;
}

/** One run at a time, and at most one every 10 minutes, across all servers. */
async function claimRun(): Promise<boolean> {
  const rows = await getSql()`insert into site_settings (key, value) values (${RUN_KEY}, (extract(epoch from now())::bigint)::text)
    on conflict (key) do update set value = excluded.value
      where site_settings.value::bigint < extract(epoch from now())::bigint - 600
    returning key`;
  return rows.length > 0;
}

let nextNudge = 0;

/** Called after a page visit is answered. Cheap when there is nothing to do; never throws. */
export async function nudgeUnpaid(): Promise<void> {
  const now = Date.now();
  if (now < nextNudge || !isBuyerListConfigured()) return;
  nextNudge = now + 5 * 60 * 1000;
  try {
    await runUnpaidReminders();
  } catch (err) {
    console.error('Unpaid reminders failed:', err instanceof Error ? err.message : err);
  }
}

export async function startUnpaid(): Promise<void> {
  const current = await getSetting(UNPAID_SETTING);
  // Starting twice keeps the first moment.
  if (!current || current === 'off') await setSetting(UNPAID_SETTING, new Date().toISOString());
}

export async function stopUnpaid(): Promise<void> {
  await setSetting(UNPAID_SETTING, 'off');
}

/** Counts for the switch: reminders sent, and how many reminded buyers then got the class. */
export async function unpaidCounts(): Promise<{
  on: boolean;
  since: string | null;
  first: number;
  second: number;
  whatsapp: number;
  bought: number;
}> {
  await ensureReminderTable();
  const setting = await getSetting(UNPAID_SETTING);
  const on = Boolean(setting && setting !== 'off');
  const [r] = (await getSql()`select count(*) filter (where step = 1)::int as first, count(*) filter (where step = 2 and channel = 'email')::int as second,
      count(*) filter (where channel = 'whatsapp')::int as whatsapp,
      (select count(distinct (p.email, p.course_slug))::int from pay_reminders p
        join class_buyers b on b.email = p.email and b.course_slug = p.course_slug and b.granted_at > p.sent_at) as bought
    from pay_reminders`) as { first: number; second: number; whatsapp: number; bought: number }[];
  return { on, since: on ? setting : null, ...r };
}
