import { getSql, isDbConfigured } from '@/lib/db';
import { getOrder } from '@/lib/lynkApi';
import { normalizeEmail } from '@/lib/members/token';

/**
 * The site's own list of who bought which class on our order page (/daftar).
 *
 * Since Dec 2026 a new buyer's access lives here, not in a Google Drive share:
 * any email works, and the class plays on the site. Buyers from before keep
 * their Drive folders (access.ts can still ask Cece's Apps Script about them).
 *
 * Two tables in the site's Neon database, made on first use:
 * - own_orders: one row per order made on our page (order id, email, class).
 *   Lynk's order answer carries no buyer details, so this is how a payment is
 *   matched to the email typed on the form.
 * - class_buyers: one row per (email, class) owned.
 *
 * An order becomes access when Lynk says it is PAID, checked at whichever
 * comes first: the order page's paid screen, the buyer signing in, or the
 * daily sweep (app/api/cron/own-orders).
 */

/** Open orders are asked about for 3 days (the "interval '3 days'" below); Lynk's payment codes expire well before that. */

export function isBuyerListConfigured(): boolean {
  return isDbConfigured();
}

let tables: Promise<void> | null = null;

function ensureTables(): Promise<void> {
  tables ??= (async () => {
    const sql = getSql();
    await sql`create table if not exists own_orders (
      order_id text primary key,
      email text not null,
      course_slug text not null,
      created_at timestamptz not null default now(),
      paid_at timestamptz,
      closed_at timestamptz
    )`;
    await sql`create index if not exists own_orders_open_by_email on own_orders (email) where paid_at is null and closed_at is null`;
    await sql`create table if not exists class_buyers (
      email text not null,
      course_slug text not null,
      order_id text,
      granted_at timestamptz not null default now(),
      ready_email_sent_at timestamptz,
      primary key (email, course_slug)
    )`;
  })().catch((err) => {
    tables = null;
    throw err;
  });
  return tables;
}

/** Remembers an order made on our page, so its payment can later be matched to the email on the form. */
export async function recordOrder(orderId: string, email: string, courseSlug: string): Promise<void> {
  await ensureTables();
  await getSql()`insert into own_orders (order_id, email, course_slug)
    values (${orderId}, ${normalizeEmail(email)}, ${courseSlug})
    on conflict (order_id) do nothing`;
}

export interface Grant {
  email: string;
  courseSlug: string;
  /** True the first time this email gets this class (so the "kelas siap" email goes once). */
  isNew: boolean;
}

/**
 * Gives the class to the email of an order Lynk has already confirmed PAID.
 * Returns null for an order not made on our page. Safe to call again.
 */
export async function grantPaidOrder(orderId: string): Promise<Grant | null> {
  await ensureTables();
  const sql = getSql();
  const rows = (await sql`update own_orders set paid_at = coalesce(paid_at, now())
    where order_id = ${orderId}
    returning email, course_slug`) as { email: string; course_slug: string }[];
  const row = rows[0];
  if (!row) return null;
  const added = await sql`insert into class_buyers (email, course_slug, order_id)
    values (${row.email}, ${row.course_slug}, ${orderId})
    on conflict (email, course_slug) do nothing
    returning email`;
  return { email: row.email, courseSlug: row.course_slug, isNew: added.length > 0 };
}

/** Asks Lynk about one open order: PAID becomes access, EXPIRED or FAILED is closed. */
export async function confirmOrder(orderId: string): Promise<Grant | null> {
  const res = await getOrder(orderId);
  if (!res.ok || !res.data) {
    if (res.code === 'ORDER_NOT_FOUND' || res.code === 'INVALID_ORDER_ID') await closeOrder(orderId);
    return null;
  }
  if (res.data.status === 'PAID') return grantPaidOrder(orderId);
  if (res.data.status === 'EXPIRED' || res.data.status === 'FAILED') await closeOrder(orderId);
  return null;
}

async function closeOrder(orderId: string): Promise<void> {
  await ensureTables();
  await getSql()`update own_orders set closed_at = now() where order_id = ${orderId} and paid_at is null and closed_at is null`;
}

/** Checks this email's open orders with Lynk (usually none), so a buyer who paid and left still gets in on sign-in. */
export async function checkOpenOrdersFor(email: string): Promise<Grant[]> {
  await ensureTables();
  const open = (await getSql()`select order_id from own_orders
    where email = ${normalizeEmail(email)} and paid_at is null and closed_at is null
      and created_at > now() - interval '3 days'
    order by created_at desc limit 5`) as { order_id: string }[];
  const grants: Grant[] = [];
  for (const { order_id } of open) {
    const grant = await confirmOrder(order_id);
    if (grant) grants.push(grant);
  }
  return grants;
}

/** The daily sweep: every open order of the last few days, then closes older ones nobody paid. */
export async function sweepOpenOrders(): Promise<{ checked: number; grants: Grant[]; closed: number }> {
  await ensureTables();
  const sql = getSql();
  const open = (await sql`select order_id from own_orders
    where paid_at is null and closed_at is null
      and created_at > now() - interval '3 days'
    order by created_at limit 100`) as { order_id: string }[];
  const grants: Grant[] = [];
  for (const { order_id } of open) {
    const grant = await confirmOrder(order_id);
    if (grant) grants.push(grant);
  }
  const stale = await sql`update own_orders set closed_at = now()
    where paid_at is null and closed_at is null
      and created_at <= now() - interval '3 days'
    returning order_id`;
  return { checked: open.length, grants, closed: stale.length };
}

/** Classes this email owns on the buyer list. */
export async function ownedFromBuyerList(email: string): Promise<string[]> {
  await ensureTables();
  const rows = (await getSql()`select course_slug from class_buyers where email = ${normalizeEmail(email)}`) as {
    course_slug: string;
  }[];
  return rows.map((r) => r.course_slug);
}

/**
 * Claims the right to send the "kelas siap" email for one grant, so two
 * requests seeing the same payment never send it twice. Call releaseReadyEmail
 * if the send then fails, so the next check tries again.
 */
export async function claimReadyEmail(email: string, courseSlug: string): Promise<boolean> {
  await ensureTables();
  const rows = await getSql()`update class_buyers set ready_email_sent_at = now()
    where email = ${normalizeEmail(email)} and course_slug = ${courseSlug} and ready_email_sent_at is null
    returning email`;
  return rows.length > 0;
}

export async function releaseReadyEmail(email: string, courseSlug: string): Promise<void> {
  await ensureTables();
  await getSql()`update class_buyers set ready_email_sent_at = null
    where email = ${normalizeEmail(email)} and course_slug = ${courseSlug}`;
}
