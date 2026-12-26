import { getSql, isDbConfigured } from '@/lib/db';
import { getOrder } from '@/lib/lynkApi';
import { normalizeEmail } from '@/lib/members/token';
import { isCapiConfigured, sendPurchase, type ClickData } from '@/lib/metaCapi';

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

export function ensureTables(): Promise<void> {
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
    // Meta Purchase from our server (lib/metaCapi.ts): what the order page saw
    // of the visit, and when the Purchase went out. Added 12 Dec 2026.
    await sql`alter table own_orders
      add column if not exists value integer,
      add column if not exists fbc text,
      add column if not exists fbp text,
      add column if not exists client_ip text,
      add column if not exists user_agent text,
      add column if not exists source_url text,
      add column if not exists phone_hash text,
      add column if not exists capi_sent_at timestamptz`;
    // Orders paid before this existed already reached Meta through Cece's script.
    await sql`update own_orders set capi_sent_at = paid_at
      where paid_at is not null and capi_sent_at is null and paid_at < '2026-12-13T00:00:00+07:00'`;
    await sql`create index if not exists own_orders_open_by_email on own_orders (email) where paid_at is null and closed_at is null`;
    await sql`create table if not exists class_buyers (
      email text not null,
      course_slug text not null,
      order_id text,
      granted_at timestamptz not null default now(),
      ready_email_sent_at timestamptz,
      primary key (email, course_slug)
    )`;
    // Where a grant without an order on our page came from: 'lynk' (a sale on
    // a Lynk page, told by Cece's script), 'drive' (an old buyer moved over from
    // Google Drive) or 'hadiah' (a gift). Added 22 Dec 2026.
    await sql`alter table class_buyers add column if not exists source text`;
    // Other classes ticked as add-ons on the same order, comma-separated slugs. Added 22 Dec 2026.
    await sql`alter table own_orders add column if not exists addon_slugs text`;
    // For the one WhatsApp reminder about an unpaid order (lib/members/unpaidWa.ts):
    // the number on the form, wiped by the daily sweep after 3 days, and when it was
    // handed to the WhatsApp assistant. Added 26 Dec 2026.
    await sql`alter table own_orders
      add column if not exists phone text,
      add column if not exists wa_tried_at timestamptz`;
  })().catch((err) => {
    tables = null;
    throw err;
  });
  return tables;
}

/** Remembers an order made on our page, so its payment can later be matched to the email on the form. */
export async function recordOrder(
  orderId: string,
  email: string,
  courseSlug: string,
  extra: { value?: number; click?: ClickData; addonSlugs?: string[]; phone?: string } = {},
): Promise<void> {
  await ensureTables();
  const c = extra.click;
  await getSql()`insert into own_orders
      (order_id, email, course_slug, value, fbc, fbp, client_ip, user_agent, source_url, phone_hash, addon_slugs, phone)
    values (${orderId}, ${normalizeEmail(email)}, ${courseSlug}, ${extra.value ?? null},
      ${c?.fbc ?? null}, ${c?.fbp ?? null}, ${c?.ip ?? null}, ${c?.userAgent ?? null}, ${c?.sourceUrl ?? null}, ${c?.phoneHash ?? null},
      ${extra.addonSlugs?.length ? extra.addonSlugs.join(',') : null}, ${extra.phone ?? null})
    on conflict (order_id) do nothing`;
}

type PaidRow = {
  email: string;
  course_slug: string;
  value: number | null;
  fbc: string | null;
  fbp: string | null;
  client_ip: string | null;
  user_agent: string | null;
  source_url: string | null;
  phone_hash: string | null;
  paid_at: Date | string;
};

/**
 * Sends the order's Purchase to Meta once (claimed in the row, so two checks
 * seeing the same payment never send twice; released if Meta refuses, so the
 * next check tries again). Never throws.
 */
export async function sendPurchaseOnce(orderId: string): Promise<boolean> {
  if (!isCapiConfigured()) return false;
  try {
    await ensureTables();
    const sql = getSql();
    const rows = (await sql`update own_orders set capi_sent_at = now()
      where order_id = ${orderId} and paid_at is not null and capi_sent_at is null
      returning email, course_slug, value, fbc, fbp, client_ip, user_agent, source_url, phone_hash, paid_at`) as PaidRow[];
    const r = rows[0];
    if (!r) return false;
    const ok = await sendPurchase({
      orderId,
      email: r.email,
      courseSlug: r.course_slug,
      value: r.value,
      fbc: r.fbc,
      fbp: r.fbp,
      ip: r.client_ip,
      userAgent: r.user_agent,
      sourceUrl: r.source_url,
      phoneHash: r.phone_hash,
      paidAt: new Date(r.paid_at),
    });
    if (!ok) await sql`update own_orders set capi_sent_at = null where order_id = ${orderId}`;
    return ok;
  } catch (err) {
    console.error('Meta CAPI: could not send for an order:', err instanceof Error ? err.message : err);
    return false;
  }
}

export interface Grant {
  email: string;
  courseSlug: string;
  /** True the first time this email gets this class (so the "kelas siap" email goes once). */
  isNew: boolean;
  /** Classes bought as add-ons on the same order, given at the same time. */
  alsoSlugs?: string[];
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
    returning email, course_slug, addon_slugs`) as { email: string; course_slug: string; addon_slugs?: string | null }[];
  const row = rows[0];
  if (!row) return null;
  const added = await sql`insert into class_buyers (email, course_slug, order_id)
    values (${row.email}, ${row.course_slug}, ${orderId})
    on conflict (email, course_slug) do nothing
    returning email`;
  const alsoSlugs = (row.addon_slugs ?? '').split(',').filter((s) => s && s !== row.course_slug);
  for (const slug of alsoSlugs) {
    await sql`insert into class_buyers (email, course_slug, order_id)
      values (${row.email}, ${slug}, ${orderId})
      on conflict (email, course_slug) do nothing
      returning email`;
  }
  await sendPurchaseOnce(orderId);
  return { email: row.email, courseSlug: row.course_slug, isNew: added.length > 0, ...(alsoSlugs.length ? { alsoSlugs } : {}) };
}

export type GrantSource = 'lynk' | 'drive' | 'hadiah';

/**
 * Puts a class on an email's list without an order on our page: a sale on a
 * Lynk page (Cece's webhook script tells the site), a buyer from before the
 * website moved over from Google Drive, or a gift. `ref` is Lynk's order ref
 * when there is one. Safe to call again: an email owns a class once.
 */
export async function grantClass(email: string, courseSlug: string, source: GrantSource, ref: string | null = null): Promise<Grant> {
  await ensureTables();
  const e = normalizeEmail(email);
  const added = await getSql()`insert into class_buyers (email, course_slug, order_id, source)
    values (${e}, ${courseSlug}, ${ref}, ${source})
    on conflict (email, course_slug) do nothing
    returning email`;
  return { email: e, courseSlug, isNew: added.length > 0 };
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
  // The number was only kept for the reminder.
  await sql`update own_orders set phone = null where phone is not null and created_at <= now() - interval '3 days'`;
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
