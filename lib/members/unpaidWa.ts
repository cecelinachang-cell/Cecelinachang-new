import { getCourseBySlug } from '@/lib/courses';
import { getSql } from '@/lib/db';
import { SITE_URL } from '@/lib/links';
import { confirmOrder, ensureTables, isBuyerListConfigured } from '@/lib/members/buyers';
import { ensureReminderTable, isDaytime, runUnpaidReminders } from '@/lib/members/unpaid';
import { sendReadyEmail } from '@/lib/members/welcome';
import { isOrderId } from '@/lib/ownCheckout';
import { readOwnOrder } from '@/lib/ownCheckoutServer';
import { getSetting, setSetting } from '@/lib/testimoni';

/**
 * One WhatsApp message for an order that is still unpaid two hours after the
 * first reminder email. It takes the place of the second email, so nobody gets
 * more than two reminders.
 *
 * The WhatsApp key stays on the computer that runs the assistant: that computer
 * asks here every few minutes who is due (POST /api/belajar/pengingat-wa) and
 * sends the message itself. An order is claimed the moment it is handed out, so
 * it can never be sent twice.
 *
 * Off until switched on; only orders made after that moment count.
 */
const WA_SETTING = 'pengingat_wa';
const MAX_PER_ASK = 5;

export interface WaReminder {
  orderId: string;
  phone: string;
  /** "Kelas Bakso Sapi Premium" */
  classTitle: string;
}

interface Row {
  order_id: string;
  phone: string;
  email: string;
  course_slug: string;
}

/** The newest unpaid order per number: reminded by email at least 2 hours ago, not paid, not messaged before. */
async function candidates(since: string): Promise<Row[]> {
  return (await getSql()`select distinct on (o.phone) o.order_id, o.phone, o.email, o.course_slug
    from own_orders o
    where o.phone is not null and o.wa_tried_at is null and o.paid_at is null
      and o.created_at > now() - interval '2 days' and o.created_at >= ${since}::timestamptz
      and exists (select 1 from pay_reminders r where r.email = o.email and r.course_slug = o.course_slug
        and r.step = 1 and r.sent_at between now() - interval '3 days' and now() - interval '2 hours')
      and not exists (select 1 from pay_reminders r where r.email = o.email and r.course_slug = o.course_slug
        and r.step = 2 and r.sent_at > now() - interval '14 days')
      and not exists (select 1 from own_orders n where n.order_id <> o.order_id
        and (n.phone = o.phone or n.email = o.email)
        and (n.wa_tried_at is not null or (n.course_slug = o.course_slug and (n.paid_at is not null or n.created_at > o.created_at)))
        and n.created_at > now() - interval '3 days')
      and not exists (select 1 from class_buyers b where b.email = o.email and b.course_slug = o.course_slug)
      and not exists (select 1 from announce_log l where l.email = o.email and l.stopped_at is not null)
    order by o.phone, o.created_at desc
    limit ${MAX_PER_ASK}`) as Row[];
}

/** Who gets a WhatsApp message now. Each order returned is claimed. */
export async function takeWaReminders(now = new Date()): Promise<{ on: boolean; items: WaReminder[] }> {
  if (!isBuyerListConfigured()) return { on: false, items: [] };
  // Being asked every few minutes also keeps the emails on time.
  await runUnpaidReminders(now).catch((err) => console.error('Unpaid reminders failed:', err instanceof Error ? err.message : err));
  await ensureReminderTable();
  const since = await getSetting(WA_SETTING);
  if (!since || since === 'off') return { on: false, items: [] };
  const items: WaReminder[] = [];
  if (!isDaytime(now)) return { on: true, items };

  const sql = getSql();
  for (const c of await candidates(since)) {
    // Lynk is asked first: someone who paid gets the class, not a reminder.
    const grant = await confirmOrder(c.order_id);
    if (grant) {
      await sendReadyEmail(grant, SITE_URL);
      continue;
    }
    const read = await readOwnOrder(c.order_id);
    if (!read.ok || read.order.status === 'PAID') continue;
    const course = await getCourseBySlug(c.course_slug);
    if (!course) continue;
    const claimed = await sql`insert into pay_reminders (order_id, step, email, course_slug, channel)
      values (${c.order_id}, 2, ${c.email}, ${c.course_slug}, 'whatsapp') on conflict do nothing returning order_id`;
    if (!claimed.length) continue;
    await sql`update own_orders set wa_tried_at = now() where order_id = ${c.order_id}`;
    items.push({ orderId: c.order_id, phone: c.phone, classTitle: `Kelas ${course.title.replace(/^kelas\s+/i, '')}` });
  }
  return { on: true, items };
}

/**
 * The message did not go out, so the second email may. 'later': the buyer is
 * chatting right now, offer the order again. 'failed': never try WhatsApp again.
 */
export async function releaseWaReminder(orderId: unknown, why: 'later' | 'failed'): Promise<boolean> {
  if (!isOrderId(orderId)) return false;
  await ensureReminderTable();
  const sql = getSql();
  const gone = await sql`delete from pay_reminders where order_id = ${orderId} and step = 2 and channel = 'whatsapp' returning order_id`;
  if (gone.length && why === 'later') await sql`update own_orders set wa_tried_at = null where order_id = ${orderId}`;
  return gone.length > 0;
}

export async function startWa(): Promise<void> {
  const current = await getSetting(WA_SETTING);
  // Starting twice keeps the first moment.
  if (!current || current === 'off') await setSetting(WA_SETTING, new Date().toISOString());
}

export async function stopWa(): Promise<void> {
  await setSetting(WA_SETTING, 'off');
}

export async function waCounts(): Promise<{ on: boolean; since: string | null; sent: number; bought: number }> {
  await ensureReminderTable();
  const setting = await getSetting(WA_SETTING);
  const on = Boolean(setting && setting !== 'off');
  const [r] = (await getSql()`select count(*)::int as sent,
      (select count(distinct (p.email, p.course_slug))::int from pay_reminders p
        join class_buyers b on b.email = p.email and b.course_slug = p.course_slug and b.granted_at > p.sent_at
        where p.channel = 'whatsapp') as bought
    from pay_reminders where channel = 'whatsapp'`) as { sent: number; bought: number }[];
  return { on, since: on ? setting : null, ...r };
}

/** The class an order is for, or null. */
export async function orderClass(orderId: string): Promise<string | null> {
  await ensureTables();
  const [row] = (await getSql()`select course_slug from own_orders where order_id = ${orderId}`) as { course_slug: string }[];
  return row?.course_slug ?? null;
}
