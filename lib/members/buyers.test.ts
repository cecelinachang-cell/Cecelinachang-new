import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny stand-in for the two tables, answering the exact queries buyers.ts sends.
type Order = { order_id: string; email: string; course_slug: string; paid: boolean; closed: boolean };
type Buyer = { email: string; course_slug: string; emailed: boolean };
const db = { orders: [] as Order[], buyers: [] as Buyer[] };

function fakeSql(strings: TemplateStringsArray, ...values: unknown[]): Promise<Record<string, unknown>[]> {
  const q = strings.join('?').replace(/\s+/g, ' ').trim();
  const v = values as string[];
  const open = (o: Order) => !o.paid && !o.closed;
  if (q.startsWith('create')) return Promise.resolve([]);
  if (q.startsWith('insert into own_orders')) {
    if (!db.orders.some((o) => o.order_id === v[0])) db.orders.push({ order_id: v[0], email: v[1], course_slug: v[2], paid: false, closed: false });
    return Promise.resolve([]);
  }
  if (q.startsWith('update own_orders set paid_at')) {
    const o = db.orders.find((x) => x.order_id === v[0]);
    if (!o) return Promise.resolve([]);
    o.paid = true;
    return Promise.resolve([{ email: o.email, course_slug: o.course_slug }]);
  }
  if (q.startsWith('insert into class_buyers')) {
    if (db.buyers.some((b) => b.email === v[0] && b.course_slug === v[1])) return Promise.resolve([]);
    db.buyers.push({ email: v[0], course_slug: v[1], emailed: false });
    return Promise.resolve([{ email: v[0] }]);
  }
  if (q.startsWith('update own_orders set closed_at = now() where order_id')) {
    const o = db.orders.find((x) => x.order_id === v[0] && open(x));
    if (o) o.closed = true;
    return Promise.resolve([]);
  }
  if (q.startsWith('select order_id from own_orders where email')) {
    return Promise.resolve(db.orders.filter((o) => o.email === v[0] && open(o)).map((o) => ({ order_id: o.order_id })));
  }
  if (q.startsWith('select order_id from own_orders where paid_at is null')) {
    return Promise.resolve(db.orders.filter(open).map((o) => ({ order_id: o.order_id })));
  }
  if (q.startsWith('update own_orders set closed_at = now() where paid_at is null')) return Promise.resolve([]);
  if (q.startsWith('select course_slug from class_buyers')) {
    return Promise.resolve(db.buyers.filter((b) => b.email === v[0]).map((b) => ({ course_slug: b.course_slug })));
  }
  if (q.startsWith('update class_buyers set ready_email_sent_at = now()')) {
    const b = db.buyers.find((x) => x.email === v[0] && x.course_slug === v[1] && !x.emailed);
    if (!b) return Promise.resolve([]);
    b.emailed = true;
    return Promise.resolve([{ email: b.email }]);
  }
  if (q.startsWith('update class_buyers set ready_email_sent_at = null')) {
    const b = db.buyers.find((x) => x.email === v[0] && x.course_slug === v[1]);
    if (b) b.emailed = false;
    return Promise.resolve([]);
  }
  throw new Error(`unexpected query: ${q}`);
}

const lynk = new Map<string, string>();
vi.mock('@/lib/db', () => ({ getSql: () => fakeSql, isDbConfigured: () => true }));
vi.mock('@/lib/lynkApi', () => ({
  getOrder: async (id: string) => {
    const status = lynk.get(id);
    return status
      ? { ok: true, http: 200, code: 'ORDER_STATUS_OK', data: { order_id: id, status } }
      : { ok: false, http: 404, code: 'ORDER_NOT_FOUND', data: null };
  },
}));

const buyers = await import('./buyers');

beforeEach(() => {
  db.orders = [];
  db.buyers = [];
  lynk.clear();
});

describe('buyer list', () => {
  it('gives the class to the email on the form once Lynk says PAID, with any email provider', async () => {
    await buyers.recordOrder('o1', '  Ibu.Ani@Yahoo.co.id ', 'bakso-sapi-premium');
    expect(await buyers.ownedFromBuyerList('ibu.ani@yahoo.co.id')).toEqual([]);
    const grant = await buyers.grantPaidOrder('o1');
    expect(grant).toEqual({ email: 'ibu.ani@yahoo.co.id', courseSlug: 'bakso-sapi-premium', isNew: true });
    expect(await buyers.ownedFromBuyerList('IBU.ANI@yahoo.co.id')).toEqual(['bakso-sapi-premium']);
  });

  it('is safe to grant the same order twice, and ignores orders not made on our page', async () => {
    await buyers.recordOrder('o1', 'a@gmail.com', 'otak-otak');
    await buyers.grantPaidOrder('o1');
    expect((await buyers.grantPaidOrder('o1'))?.isNew).toBe(false);
    expect(await buyers.ownedFromBuyerList('a@gmail.com')).toEqual(['otak-otak']);
    expect(await buyers.grantPaidOrder('from-lynk-page')).toBeNull();
  });

  it('on sign-in, turns a paid open order into access and closes an expired one', async () => {
    await buyers.recordOrder('paid', 'b@gmail.com', 'meat-pie');
    await buyers.recordOrder('expired', 'b@gmail.com', 'fu-kian');
    lynk.set('paid', 'PAID');
    lynk.set('expired', 'EXPIRED');
    const grants = await buyers.checkOpenOrdersFor('b@gmail.com');
    expect(grants.map((g) => g.courseSlug)).toEqual(['meat-pie']);
    expect(await buyers.ownedFromBuyerList('b@gmail.com')).toEqual(['meat-pie']);
    expect(db.orders.find((o) => o.order_id === 'expired')?.closed).toBe(true);
  });

  it('leaves a still-pending order open for the next check', async () => {
    await buyers.recordOrder('later', 'c@gmail.com', 'lapis-legit');
    lynk.set('later', 'PENDING');
    const sweep = await buyers.sweepOpenOrders();
    expect(sweep.checked).toBe(1);
    expect(sweep.grants).toEqual([]);
    lynk.set('later', 'PAID');
    expect((await buyers.sweepOpenOrders()).grants.map((g) => g.email)).toEqual(['c@gmail.com']);
  });

  it('lets only one request send the "kelas siap" email, and retries after a failed send', async () => {
    await buyers.recordOrder('o1', 'd@gmail.com', 'ogura-softcake');
    await buyers.grantPaidOrder('o1');
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(true);
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(false);
    await buyers.releaseReadyEmail('d@gmail.com', 'ogura-softcake');
    expect(await buyers.claimReadyEmail('d@gmail.com', 'ogura-softcake')).toBe(true);
  });
});
